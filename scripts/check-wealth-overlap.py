"""Offline NFKC/8-gram audit against supplied corpus and pre-change copy."""
import json
import re
import subprocess
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REF = Path('C:/Users/pc/agents/in/wealth_1221/ref')
OUT = Path('C:/Users/pc/agents/out/wealth_1221')
titles = ["돈을 모으는 나의 기질", "수입의 길이 넓어지는 때", "지출이 반복되는 자리", "직장과 내 일 사이의 선택", "돈으로 얽힌 관계의 경계", "앞으로 다섯 해의 재물 흐름", "무리한 결정을 멈출 신호", "열두 달, 돈을 지키는 실천"]
exclusions = titles + ['사주 등급', '명운록', '천기문', '고객센터', 'gmail.com', 'ALL RIGHTS RESERVED']
def norm(text):
    text = unicodedata.normalize('NFKC', text)
    for word in exclusions:
        text = text.replace(unicodedata.normalize('NFKC', word), '')
    return ''.join(c.lower() for c in text if not c.isspace() and not unicodedata.category(c).startswith(('P', 'Z', 'C')))
def windows(text):
    t = norm(text)
    return {t[i:i+8] for i in range(len(t)-7) if not t[i:i+8].isdigit()}
def strings(value):
    if isinstance(value, str): return [value]
    if isinstance(value, list): return [s for v in value for s in strings(v)]
    if isinstance(value, dict): return [s for v in value.values() for s in strings(v)]
    return []
refs = {'competitor': [], 'past_own': []}
for file in REF.iterdir():
    if file.suffix in ['.md', '.txt']:
        refs['competitor'].append((file.name, file.read_text(encoding='utf-8-sig')))
# Audit includes all nested strings to avoid silently omitting any old or competitor copy.
audit = json.loads((REF/'copy_audit.json').read_text(encoding='utf-8-sig'))
refs['competitor'].append(('copy_audit.json (all strings)', '\n'.join(strings(audit))))
refs['past_own'].append(('copy_audit.json (all strings)', '\n'.join(strings(audit))))
for name in ['WealthWebtoon.tsx', 'SajuGradeLanding.tsx', 'SajuGradeTeaser.tsx', 'SajuGradePackPicker.tsx']:
    path = f'src/components/products/{name}'
    old = subprocess.check_output(['git', 'show', f'ecaaeac:{path}'], cwd=ROOT).decode('utf-8')
    refs['past_own'].append((f'ecaaeac:{path}', old))
corpora = {group: {label: windows(text) for label, text in files} for group, files in refs.items()}
data = json.loads((OUT/'content_checks.json').read_text(encoding='utf-8'))
matches = {group: [] for group in refs}
for sample, chapters in enumerate(data['readings']):
    for chapter in chapters:
        for para, text in enumerate(chapter['paragraphs']):
            target = windows(text)
            for group, files in corpora.items():
                for label, grams in files.items():
                    common = sorted(target & grams)
                    if common: matches[group].append({'sample': sample+1, 'chapter': chapter['no'], 'paragraph': para+1, 'source': label, 'match8': common})
result = {'method': 'NFKC → 명시 제외어 제거 → 공백·구두점 제거 → 소문자 → 8자 슬라이딩 윈도. 숫자만인 8자는 별도 제외.',
          'exclusions': [{'text': t, 'reason': '확정된 자사 목차 제목; 실제 본문만 검사' if t in titles else '기존 verification.json의 브랜드·기능·일반 표기 제외를 계승'} for t in exclusions],
          'targets': '5 inputs × 8 chapters × 4 paragraphs; full newly authored reading prose',
          'sources': {g: [label for label, _ in files] for g, files in refs.items()},
          'matches': matches, 'match_count': {g: sum(len(v['match8']) for v in m) for g, m in matches.items()}}
(OUT/'overlap_check.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
(OUT/'overlap_check.md').write_text('# 재물운 본문 8자 중복 검사\n\n' + '\n'.join(f'- {g}: {n}건' for g,n in result['match_count'].items()) + '\n\n고정 목차 제목과 기존 verification.json의 일반 표기는 제외했습니다. 비교 대상은 제공된 전체 코퍼스 및 ecaaeac의 기존 자사 컴포넌트입니다. 5개 입력의 본문 160문단을 검사했습니다.\n', encoding='utf-8')
print(json.dumps(result['match_count'], ensure_ascii=False))
if any(result['match_count'].values()):
    for group, ms in matches.items():
        for m in ms[:20]: print(group, m)
    raise SystemExit(1)
