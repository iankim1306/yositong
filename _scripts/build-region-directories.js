/**
 * build-region-directories.js
 * 시군구별 + 시도별 정적 디렉토리 페이지 생성 (영문 slug)
 * /regions/{sido-slug}-{sigungu-slug}/index.html
 * /regions/{sido-slug}/index.html (시도 통합)
 */
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { getSidoSlug, getSigunguSlug, getRegionSlug, SIDO_SLUGS, SIGUNGU_SLUGS, SIDO_ORDER } from './region-romanize.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const DATA_PATH = resolve(ROOT, 'data/facilities-by-sigungu.json');
const WELFARE_PATH = resolve(ROOT, 'data/welfare.json');
const REGION_DIR = resolve(ROOT, 'regions');

// 구인공고 접수 창구.
// 외부 폼(구글폼/Tally)을 만들면 이 한 줄만 그 URL 로 바꾸면 전 페이지에 반영된다.
// 폼이 생기기 전에는 문의 페이지로 받는다 — 버튼이 없는 것보다 낫다.
const JOB_POST_FORM_URL = process.env.JOB_POST_FORM_URL || '/contact/#job-post';

console.log('━━━ 시군구 디렉토리 정적 페이지 생성 (영문 slug) ━━━');
const data = JSON.parse(readFileSync(DATA_PATH, 'utf8'));

// 채용공고 데이터 (시도별 그룹화)
let welfareJobs = [];
try {
  welfareJobs = JSON.parse(readFileSync(WELFARE_PATH, 'utf8'));
} catch { welfareJobs = []; }
const jobsBySido = {};
for (const j of welfareJobs) {
  if (!j.sido) continue;
  if (!jobsBySido[j.sido]) jobsBySido[j.sido] = [];
  jobsBySido[j.sido].push(j);
}
// 구인공고 (fetch-welfare.cjs 가 빌드 전에 갱신한다)
// 빌드 때 읽어 HTML 에 그대로 박는다 → 런타임 fetch 0, Vercel 함수 호출 0.
let welfareJobsList = [];
try {
  welfareJobsList = JSON.parse(readFileSync(resolve(ROOT, 'data/welfare.json'), 'utf8'));
} catch { welfareJobsList = []; }
const jobsBySigungu = {};
for (const j of welfareJobsList) {
  if (!j.sido || !j.sigungu) continue;
  const k = `${j.sido}|${j.sigungu}`;
  (jobsBySigungu[k] = jobsBySigungu[k] || []).push(j);
}
function jobsFor(sido, sigungu) {
  const exact = jobsBySigungu[`${sido}|${sigungu}`];
  if (exact) return exact;
  // "부천시 원미구" 처럼 지역 데이터가 더 자세한 경우를 흡수한다
  const head = String(sigungu).split(/\s+/)[0];
  return jobsBySigungu[`${sido}|${head}`] || [];
}
function fmtDate(d) {
  const t = String(d || '').replace(/[^0-9]/g, '');
  return t.length === 8 ? `${t.slice(0,4)}.${t.slice(4,6)}.${t.slice(6,8)}` : '';
}
function renderJobs(list) {
  // 이 페이지는 "요양보호사 일자리"로 들어온 사람이 보는 곳이다.
  // 사회복지시설 전체 구인이 섞여 오므로(생활재활교사·조리원 등) 요양 관련을 먼저 보여주고
  // 아닌 것은 배지로 구분해 둔다. 걸러 버리면 공고 있는 지역이 67곳 → 20곳대로 줄어든다.
  const sorted = list.slice().sort((a, b) => (b.isCare === true) - (a.isCare === true));
  return sorted.slice(0, 12).map(j => `<article class="job-card">
<h3 class="job-card-title">${j.isCare ? '<span class="job-badge">요양보호</span> ' : ''}${esc(j.title)}</h3>
<div class="job-card-meta"><strong>${esc(j.companyName)}</strong>${j.address ? ' · ' + esc(j.address.split(/\s+/).slice(0,3).join(' ')) : ''}</div>
<ul class="job-card-facts">
${j.rcrtFld ? `<li><span>모집분야</span>${esc(j.rcrtFld)}</li>` : ''}
${j.headcount ? `<li><span>모집인원</span>${esc(j.headcount)}명</li>` : ''}
${j.wageCond ? `<li><span>급여</span>${esc(j.wageCond.slice(0,60))}</li>` : ''}
${j.emplStle ? `<li><span>고용형태</span>${esc(j.emplStle)}</li>` : ''}
${j.accpClseDe ? `<li><span>접수마감</span>${fmtDate(j.accpClseDe)}</li>` : ''}
</ul>
${j.sourceUrl ? `<a class="job-card-link" href="${esc(j.sourceUrl)}" target="_blank" rel="noopener nofollow">공고 원문 보기</a>` : ''}
</article>`).join('\n');
}

const regionKeys = Object.keys(data);

// 시도별 시군구 그룹
const sidoGroups = {};
for (const key of regionKeys) {
  const r = data[key];
  if (!r.sido || !r.sigungu) continue;
  if (!sidoGroups[r.sido]) sidoGroups[r.sido] = [];
  const slug = getRegionSlug(r.sido, r.sigungu);
  sidoGroups[r.sido].push({ ...r, slug });
}

let created = 0;

// ─── 시군구 페이지 ───
for (const key of regionKeys) {
  const region = data[key];
  const { sido, sigungu, total, care, home, day, other, facilities } = region;
  if (!sido || !sigungu) continue;

  const slug = getRegionSlug(sido, sigungu);
  const dirPath = resolve(REGION_DIR, slug);
  mkdirSync(dirPath, { recursive: true });

  // 인근 지역 링크.
  // 예전엔 시설 수 상위 6곳을 고정으로 잘라 썼는데, 그러면 큰 지역 6곳이 링크를 독식하고
  // 나머지 시군구는 내부 링크를 시도 페이지 1개밖에 못 받아 색인에서 밀렸다(265곳 중 140곳).
  // 가나다순으로 세운 뒤 자기 위치 기준으로 회전시켜, 전 시군구가 같은 수를 주고받게 한다.
  const sidoAll = (sidoGroups[sido] || [])
    .slice()
    .sort((a, b) => a.sigungu.localeCompare(b.sigungu, 'ko'));
  const myIdx = sidoAll.findIndex(n => n.sigungu === sigungu);
  const linkCount = Math.min(8, Math.max(0, sidoAll.length - 1));
  const neighbors = [];
  for (let i = 1; i <= linkCount; i++) {
    neighbors.push(sidoAll[(myIdx + i) % sidoAll.length]);
  }

  const careList = facilities.filter(f => f.primarySlug === 'care');
  const homeList = facilities.filter(f => f.primarySlug === 'home');
  const dayList = facilities.filter(f => f.primarySlug === 'day');
  const otherList = facilities.filter(f => f.primarySlug === 'other');

  const regionJobs = jobsFor(sido, sigungu);
  const html = buildSigunguPage({ sido, sigungu, slug, total, care, home, day, other, careList, homeList, dayList, otherList, neighbors, regionJobs });
  writeFileSync(resolve(dirPath, 'index.html'), html, 'utf8');
  created++;
  if (created % 50 === 0) console.log(`  ${created} 생성...`);
}
console.log(`✓ ${created}개 시군구 페이지 생성`);

// ─── 시도 통합 페이지 ───
let sidoCreated = 0;
for (const sido of SIDO_ORDER) {
  const sidoSlug = getSidoSlug(sido);
  const dirPath = resolve(REGION_DIR, sidoSlug);
  mkdirSync(dirPath, { recursive: true });

  const sigungus = (sidoGroups[sido] || []).sort((a, b) => b.total - a.total);
  const totalAll = sigungus.reduce((s, r) => s + r.total, 0);

  // 시도 전체 공고를 모아 넘긴다. 2026-12-08 까지 시도 페이지는 시군구 카드만 있는
  // 452~1,234자짜리 껍데기였고, 네이버에서 "대전 요양보호사 구직" 185노출 CTR 0.5% 였다.
  const sidoJobs = welfareJobsList.filter(j => j.sido === sido);
  const html = buildSidoPage({ sido, sidoSlug, sigungus, totalAll, sidoJobs });
  writeFileSync(resolve(dirPath, 'index.html'), html, 'utf8');
  sidoCreated++;
}
console.log(`✓ ${sidoCreated}개 시도 페이지 생성`);

// ─── /regions 허브 (전국 시군구 전체 목록) ───
// 이 페이지가 없어서 265개 시군구로 들어가는 문이 시도 페이지뿐이었다.
writeFileSync(resolve(REGION_DIR, 'index.html'), buildRegionsHub({ sidoGroups }), 'utf8');
console.log('✓ /regions 허브 생성');

console.log('━━━ 완료 ━━━');

// ═══════════════════════════════════
// HTML 빌더
// ═══════════════════════════════════

function nav() {
  return `<nav class="nav"><div class="nav-inner">
<a href="/" class="logo">요양보호사 정보</a>
<a href="/regions">지역별 시설</a>
<a href="/academy">학원가이드</a>
<a href="/quiz">문제풀이</a>
<a href="/regions">지역별</a>
<a href="/blog">정보글</a>
</div></nav>`;
}

function footer() {
  return `<footer class="footer">
<div class="brand">요양보호사 정보</div>
<div>© 2026 yositong.com</div>
<div style="margin-top:12px;">
<a href="/regions">지역별 시설</a>·<a href="/academy">학원가이드</a>·<a href="/quiz">문제풀이</a>·<a href="/blog">정보글</a>·<a href="/about">소개</a>·<a href="/contact">문의</a>·<a href="/privacy">개인정보처리방침</a>
</div></footer>`;
}

function esc(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

function regionCSS() {
  return `<style>
.region-hero{background:linear-gradient(180deg,var(--bg) 0%,var(--accent-soft) 100%);padding:48px 24px 32px;border-bottom:1px solid var(--line)}
.region-hero-inner{max-width:1100px;margin:0 auto}
.region-hero h1{font-size:32px;font-weight:700;margin:0 0 8px;letter-spacing:-1px;line-height:1.3}
.region-hero p{font-size:17px;color:var(--ink-2);margin:0 0 24px}
.region-stats{display:flex;gap:12px;flex-wrap:wrap}
.region-stat{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:14px 20px;min-width:120px;text-align:center}
.region-stat .num{font-size:24px;font-weight:700;color:var(--accent)}
.region-stat .label{font-size:13px;color:var(--ink-2);margin-top:2px}
.tab-bar{display:flex;gap:0;border-bottom:2px solid var(--line);margin-bottom:24px}
.tab-btn{padding:12px 24px;font-size:16px;font-weight:600;color:var(--ink-3);cursor:pointer;border:none;background:none;border-bottom:2px solid transparent;margin-bottom:-2px;transition:all .15s}
.tab-btn:hover{color:var(--ink)}.tab-btn.active{color:var(--accent);border-bottom-color:var(--accent)}
.tab-content{display:none}.tab-content.active{display:block}
.fclt-list{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
.fclt-card{padding:20px;border:1px solid var(--line);border-radius:12px;background:var(--surface);transition:all .2s}
.fclt-card:hover{border-color:var(--accent);transform:translateY(-2px);box-shadow:0 4px 12px rgba(0,0,0,.05)}
.fclt-card h3{font-size:17px;font-weight:700;margin:0 0 8px;letter-spacing:-.3px;line-height:1.4}
.fclt-card .fclt-meta{font-size:14px;color:var(--ink-2);display:flex;align-items:flex-start;gap:6px;margin-bottom:4px}
.fclt-card .fclt-meta img{width:14px;height:14px;opacity:.5;margin-top:3px;flex-shrink:0}
.fclt-types{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}
.fclt-type-tag{font-size:12px;padding:3px 8px;border-radius:4px;font-weight:600}
.fclt-type-tag.care{background:#e6f4ea;color:#1e8e3e}
.fclt-type-tag.home{background:#e8f0fe;color:#1a73e8}
.fclt-type-tag.day{background:#fef7e0;color:#f29900}
.fclt-type-tag.other{background:#f1f3f4;color:#5f6368}
.neighbors{margin-top:40px;padding-top:32px;border-top:1px solid var(--line)}
.neighbors h2{font-size:20px;font-weight:700;margin:0 0 16px}
.neighbor-links{display:flex;gap:10px;flex-wrap:wrap}
.neighbor-link{display:inline-flex;align-items:center;gap:6px;padding:10px 18px;border:1px solid var(--line);border-radius:8px;background:var(--surface);font-size:15px;font-weight:500;color:var(--ink);transition:all .15s;text-decoration:none}
.neighbor-link:hover{border-color:var(--accent);color:var(--accent)}
.neighbor-link .nb-count{font-size:13px;color:var(--ink-3)}
.jobs-section{background:var(--accent-soft);border:1px solid var(--line);border-radius:12px;padding:24px;margin-bottom:32px}
.jobs-section h2{font-size:18px;font-weight:700;margin:0 0 16px}
.jobs-section .job-list{display:flex;flex-direction:column;gap:12px}
.jobs-section .job-item{display:flex;justify-content:space-between;align-items:center;padding:14px 16px;background:var(--surface);border-radius:8px;border:1px solid var(--line);text-decoration:none;color:inherit}
.jobs-section .job-item:hover{border-color:var(--accent)}
.jobs-section .job-title{font-weight:600;font-size:15px}
.jobs-section .job-company{font-size:13px;color:var(--ink-2)}
.jobs-section .job-wage{font-size:14px;font-weight:600;color:var(--accent);white-space:nowrap}
.jobs-section .jobs-loading{text-align:center;padding:20px;color:var(--ink-3);font-size:15px}
.jobs-cta-lead{margin:0 0 16px;font-size:15px;line-height:1.7;color:var(--ink-2)}
.jobs-cta-btn{display:inline-block;padding:12px 22px;background:var(--accent);color:#fff;border-radius:8px;text-decoration:none;font-weight:700;font-size:15px}
.jobs-cta-btn:hover{opacity:.9}
.jobs-cta-note{margin:12px 0 0;font-size:13px;color:var(--ink-3);line-height:1.6}
.jobs-live{margin:0 0 28px}
.jobs-live h2{font-size:20px;margin:0 0 6px}
.jobs-live-n{color:var(--accent);font-size:16px}
.jobs-live-note{margin:0 0 16px;font-size:13px;color:var(--ink-3)}
.job-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}
.job-card{border:1px solid var(--line);border-radius:10px;padding:16px 18px;background:var(--surface)}
.job-card-title{font-size:16px;font-weight:700;margin:0 0 6px;line-height:1.45}
.job-badge{display:inline-block;padding:2px 7px;border-radius:4px;background:var(--accent);color:#fff;font-size:11.5px;font-weight:700;vertical-align:middle}
.job-card-meta{font-size:13.5px;color:var(--ink-2);margin-bottom:10px}
.job-card-facts{list-style:none;margin:0;padding:0;font-size:13.5px}
.job-card-facts li{display:flex;gap:8px;padding:3px 0;color:var(--ink-2)}
.job-card-facts li span{flex:0 0 62px;color:var(--ink-3)}
.job-card-link{display:inline-block;margin-top:10px;font-size:13.5px;color:var(--accent);font-weight:600;text-decoration:none}
@media(max-width:600px){.job-cards{grid-template-columns:1fr}}
.seo-block{margin-top:40px;padding:32px;background:var(--surface);border:1px solid var(--line);border-radius:12px}
.seo-block h2{font-size:20px;margin:0 0 12px}.seo-block p{color:var(--ink-2);font-size:15px;line-height:1.8;margin:0 0 12px}
.show-more-btn{display:block;width:100%;padding:14px;border:1px solid var(--line);border-radius:8px;background:var(--surface);font-size:15px;font-weight:600;color:var(--ink-2);cursor:pointer;text-align:center;margin-top:16px;transition:all .15s}
.show-more-btn:hover{border-color:var(--accent);color:var(--accent)}
.dong-block{margin:32px 0 8px}
.dong-block h2{font-size:20px;margin:0 0 8px}
.dong-lead{font-size:15px;line-height:1.7;color:var(--ink-2);margin:0 0 16px}
.dong-links{display:flex;flex-wrap:wrap;gap:8px}
.dong-chip{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border:1px solid var(--line);border-radius:999px;background:var(--surface);font-size:14px;font-weight:500;color:var(--ink);cursor:pointer;transition:all .15s;font-family:inherit}
.dong-chip:hover{border-color:var(--accent);color:var(--accent)}
.dong-chip.active{background:var(--accent);border-color:var(--accent);color:#fff}
.dong-chip.active .nb-count{color:rgba(255,255,255,.85)}
.dong-empty{padding:24px 0;color:var(--ink-2);font-size:15px;text-align:center}
.sido-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px}
.sido-card{padding:20px;border:1px solid var(--line);border-radius:12px;background:var(--surface);transition:all .2s;text-decoration:none;color:inherit;display:block}
.sido-card:hover{border-color:var(--accent);transform:translateY(-2px);box-shadow:0 4px 12px rgba(0,0,0,.05)}
.sido-card h3{font-size:18px;font-weight:700;margin:0 0 6px}.sido-card .sg-count{font-size:14px;color:var(--ink-2)}
.dist-table{width:100%;border-collapse:collapse;margin:16px 0;font-size:15px}
.dist-table th,.dist-table td{padding:12px 14px;text-align:left;border-bottom:1px solid var(--line)}
.dist-table th{background:var(--accent-soft);color:var(--accent);font-weight:700;font-size:14px}
.dist-table td:first-child{font-weight:600}
.dist-table td:nth-child(2),.dist-table td:nth-child(3){color:var(--ink-2)}
.faq-block{margin:8px 0 16px}
.faq-item{border:1px solid var(--line);border-radius:10px;margin-bottom:8px;background:var(--surface)}
.faq-item summary{padding:14px 18px;font-weight:600;font-size:15px;cursor:pointer;list-style:none;position:relative;padding-right:40px}
.faq-item summary::after{content:'+';position:absolute;right:18px;top:50%;transform:translateY(-50%);font-size:20px;color:var(--accent);font-weight:700}
.faq-item[open] summary::after{content:'−'}
.faq-item p{padding:0 18px 16px;margin:0;color:var(--ink-2);font-size:14px;line-height:1.7}
.faq-item p a{color:var(--accent);text-decoration:underline}
@media(max-width:900px){.fclt-list{grid-template-columns:repeat(2,1fr)}}
@media(max-width:600px){.fclt-list{grid-template-columns:1fr}.region-hero h1{font-size:24px}.region-stats{flex-direction:row}.region-stat{flex:1;min-width:0;padding:12px}.region-stat .num{font-size:20px}.tab-btn{padding:10px 14px;font-size:14px}}
</style>`;
}

function renderCards(list, max) {
  return list.slice(0, max).map(f => {
    const sc = f.primarySlug || 'other';
    const th = (f.typeNames||[]).slice(0,3).map(t=>`<span class="fclt-type-tag ${sc}">${esc(t)}</span>`).join('');
    const ds = f.designatedDate ? `${f.designatedDate.slice(0,4)}.${f.designatedDate.slice(4,6)}.${f.designatedDate.slice(6,8)}` : '';
    return `<div class="fclt-card"><h3>${esc(f.name)}</h3><div class="fclt-meta"><img src="/assets/icons/pin.svg" alt="" loading="lazy" decoding="async">${esc(f.address||'')}</div>${ds?`<div class="fclt-meta"><img src="/assets/icons/calendar.svg" alt="" loading="lazy" decoding="async">지정일 ${ds}</div>`:''}<div class="fclt-types">${th}</div></div>`;
  }).join('\n');
}

// ─── JobPosting JSON-LD ───
function ymdToISO(s) {
  if (!s || String(s).length !== 8) return null;
  const y = String(s).slice(0,4), m = String(s).slice(4,6), d = String(s).slice(6,8);
  return `${y}-${m}-${d}`;
}
function mapEmploymentType(emp) {
  if (!emp) return 'OTHER';
  if (emp.includes('정규')) return 'FULL_TIME';
  if (emp.includes('시간') || emp.includes('파트')) return 'PART_TIME';
  if (emp.includes('계약')) return 'CONTRACTOR';
  if (emp.includes('일용')) return 'TEMPORARY';
  return 'OTHER';
}
function jobPostingLD(job) {
  const datePosted = ymdToISO(job.postedAt);
  const validThrough = ymdToISO(job.deadline);
  const post = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    "title": job.title || '요양보호사 모집',
    "description": (job.dtyCntn || job.title || '요양보호사 업무').slice(0, 500),
    "hiringOrganization": {
      "@type": "Organization",
      "name": job.companyName || '요양시설'
    },
    "jobLocation": {
      "@type": "Place",
      "address": {
        "@type": "PostalAddress",
        "addressRegion": job.sido || '',
        "addressLocality": job.sigungu || '',
        "streetAddress": job.address || '',
        "addressCountry": "KR"
      }
    },
    "employmentType": mapEmploymentType(job.employType),
    "industry": "요양/사회복지",
    "directApply": false
  };
  if (datePosted) post.datePosted = datePosted;
  if (validThrough) post.validThrough = validThrough;
  if (job.salary || job.wageCond) {
    post.baseSalary = {
      "@type": "MonetaryAmount",
      "currency": "KRW",
      "value": { "@type": "QuantitativeValue", "value": String(job.salary || job.wageCond), "unitText": "MONTH" }
    };
  }
  return post;
}
function jobPostingsJSONLD() {
  // 🔴 2026-11-19 비활성화.
  // welfare.json 이 4월에 멈춰 모든 공고의 validThrough 가 지났는데도
  // 248개 지역 페이지가 만료된 JobPosting 구조화 데이터를 뿌리고 있었다.
  // 구글은 만료 공고를 수동 조치 대상으로 본다. 공고 공급이 복구될 때까지 내보내지 않는다.
  return '';
}
function _unused_jobPostingsJSONLD(sido, max = 5) {
  const list = (jobsBySido[sido] || []).slice(0, max);
  if (list.length === 0) return '';
  return list.map(j => `<script type="application/ld+json">${JSON.stringify(jobPostingLD(j))}</script>`).join('\n');
}

// ─── SEO 보강 헬퍼 ───
function profileFromDistribution(care, home, day, total) {
  if (total === 0) return 'balanced';
  const cR = care/total, hR = home/total, dR = day/total;
  if (cR >= 0.5) return 'care_dominant';
  if (hR >= 0.5) return 'home_dominant';
  if (dR >= 0.3) return 'day_significant';
  if (cR > hR && cR > dR) return 'care_lean';
  if (hR > cR && hR > dR) return 'home_lean';
  return 'balanced';
}

function openingParagraph(sido, sigungu, total, care, home, day, profile) {
  const region = `${sido} ${sigungu}`;
  switch (profile) {
    case 'care_dominant':
      return `${region}는 입소형 <strong>요양원이 중심</strong>인 지역입니다. 전체 ${total.toLocaleString()}곳 중 요양원이 ${care}곳으로 약 ${Math.round(care/total*100)}%를 차지하여, 24시간 돌봄이 필요한 어르신을 위한 시설 인프라가 잘 갖춰져 있습니다. 요양보호사 채용도 입소시설 중심의 3교대 근무 형태가 다수입니다.`;
    case 'home_dominant':
      return `${region}는 <strong>재가(방문요양) 서비스가 활발</strong>한 지역입니다. 전체 ${total.toLocaleString()}곳 중 방문요양센터가 ${home}곳으로 약 ${Math.round(home/total*100)}%를 차지하며, 어르신 자택에서 돌봄을 받는 형태가 보편적입니다. 시간제·파트타임 근무를 원하는 요양보호사에게 유리합니다.`;
    case 'day_significant':
      return `${region}는 <strong>주야간보호센터 비중이 높은</strong> 지역입니다. 전체 ${total.toLocaleString()}곳 중 주야간보호가 ${day}곳(약 ${Math.round(day/total*100)}%)으로, 낮 시간대 어르신 돌봄 수요가 큽니다. 주간 고정 근무를 선호하는 요양보호사에게 적합합니다.`;
    case 'care_lean':
      return `${region}에는 총 ${total.toLocaleString()}곳의 장기요양기관이 운영되고 있으며, 그중 요양원이 ${care}곳으로 가장 많습니다. 입소시설 중심의 안정적인 정규직 채용이 활발한 지역입니다.`;
    case 'home_lean':
      return `${region}에는 총 ${total.toLocaleString()}곳의 장기요양기관이 있으며, 방문요양센터가 ${home}곳으로 가장 많습니다. 출퇴근 부담이 적은 재가 근무를 원한다면 좋은 선택지입니다.`;
    default:
      return `${region}에는 총 ${total.toLocaleString()}곳의 장기요양기관이 다양한 형태로 운영되고 있습니다. 요양원 ${care}곳, 방문요양 ${home}곳, 주야간보호 ${day}곳으로 시설 유형이 고르게 분포해 있어, 본인의 라이프스타일과 근무 선호에 따라 다양한 일자리를 선택할 수 있습니다.`;
  }
}

function distributionTable(care, home, day, other, total) {
  const row = (n, c) => `<tr><td>${n}</td><td>${c.toLocaleString()}곳</td><td>${total>0?Math.round(c/total*100):0}%</td></tr>`;
  return `<table class="dist-table">
<thead><tr><th>시설 종류</th><th>시설 수</th><th>비중</th></tr></thead>
<tbody>${row('요양원',care)}${row('방문요양',home)}${row('주야간보호',day)}${other>0?row('기타',other):''}</tbody>
</table>`;
}

function faqBlock(sido, sigungu) {
  const region = `${sido} ${sigungu}`;
  return `<div class="faq-block">
<details class="faq-item"><summary>${region} 요양보호사 평균 시급은 얼마인가요?</summary><p>${region} 지역 요양보호사의 평균 시급은 약 12,000~14,000원 수준이며, 시설 종류와 근무 형태(주간/야간/3교대)에 따라 차이가 있습니다. 정규직 월급은 약 230만 원 ~ 270만 원입니다. 정확한 시급은 시설별 채용공고에서 확인해주세요.</p></details>
<details class="faq-item"><summary>${region}에서 요양보호사 자격증 어떻게 취득하나요?</summary><p>요양보호사 자격증은 보건복지부 지정 교육기관에서 320시간 교육을 이수한 뒤 국가시험에 합격하면 취득할 수 있습니다. 국비지원(내일배움카드)을 활용하면 교육비 부담을 크게 줄일 수 있습니다. <a href="/academy">학원가이드</a>에서 자세한 정보를 확인하세요.</p></details>
<details class="faq-item"><summary>${region} 요양시설 채용공고 어디서 보나요?</summary><p>아래 채용공고 영역에 ${sido} 지역 공고를 표시합니다. 다만 공공데이터로 들어오는 사회복지시설 공고라 건수가 많지 않습니다. 공고 수만 놓고 보면 워크넷이나 요양 전문 구인 사이트가 훨씬 많으니, 이 페이지는 <strong>우리 동네에 어떤 기관이 있는지</strong> 파악하는 데 쓰고 관심 가는 곳에 직접 전화해 보는 쪽이 빠릅니다.</p></details>
</div>`;
}

function jsonLD(sido, sigungu, total, url, slug, sidoSlug) {
  const place = {
    "@context": "https://schema.org",
    "@type": "Place",
    "name": `${sido} ${sigungu} 요양보호사 구인구직`,
    "description": `${sido} ${sigungu} 지역 장기요양기관 ${total}곳 정보 및 채용공고`,
    "url": url,
    "address": { "@type": "PostalAddress", "addressRegion": sido, "addressLocality": sigungu, "addressCountry": "KR" }
  };
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "홈", "item": "https://yositong.com/" },
      { "@type": "ListItem", "position": 2, "name": sido, "item": `https://yositong.com/regions/${sidoSlug}/` },
      { "@type": "ListItem", "position": 3, "name": sigungu, "item": url }
    ]
  };
  return `<script type="application/ld+json">${JSON.stringify(place)}</script>
<script type="application/ld+json">${JSON.stringify(breadcrumb)}</script>`;
}

function buildSigunguPage({ sido, sigungu, slug, total, care, home, day, other, careList, homeList, dayList, otherList, neighbors, regionJobs = [] }) {
  // 제목에 쓰는 말은 네이버 실측 검색어에서 가져왔다(2026-11-30, 최근 7일 상위 30 중 17개가
  // "지역명 + 구인/구직/일자리/모집" 형태). 예: 영등포구요양보호사구직 · 송파구 요양보호사구인 ·
  // 관악구시설요양보호사모집 · 홍성요양보호사일자리 · 부산동래구 요양원요양보호사 구인.
  // 그런데 기존 제목엔 "일자리"뿐이고 구인·구직·모집이 한 번도 안 들어가 있었다.
  // 중랑구가 248노출에 CTR 1.6% 였던 이유로 보인다(뜨긴 뜨는데 검색어가 제목에 없음).
  // "디렉토리"는 아무도 검색하지 않아 뺐다.
  const title = `${sido} ${sigungu} 요양보호사 구인구직 — 요양원·방문요양 ${total}곳 일자리`;
  const desc = `${sido} ${sigungu} 요양보호사 구인·구직 정보. 지역 장기요양기관 ${total}곳 — 요양원 ${care}곳, 방문요양 ${home}곳, 주야간보호 ${day}곳의 위치와 채용 공고를 한눈에 확인하세요.`;
  const url = `https://yositong.com/regions/${slug}`;
  const sidoSlug = getSidoSlug(sido);

  const allFac = JSON.stringify({ care: careList, home: homeList, day: dayList, other: otherList });
  const profile = profileFromDistribution(care, home, day, total);

  // ─── 읍·면·동 묶음 ───────────────────────────────────────────────
  // 2026-12-19 추가. 네이버 검색어를 보면 사람들이 시군구가 아니라 동네 단위로
  // 찾는다: '향남 요양보호사 일자리시설'(CTR 50%), '안락동요양보호사구인구직'.
  // 전용 페이지를 249개 더 만드는 대신(도어웨이로 보일 위험·갱신 부담) 이미
  // CTR 10%인 시군구 페이지 안에서 묶어 준다. 시설 목록은 allF 로 이미 통째로
  // 들어가 있으니 칩을 누르면 거르기만 하면 된다 — 중복 콘텐츠가 안 생긴다.
  const dongCount = new Map();
  for (const f of [...careList, ...homeList, ...dayList, ...otherList]) {
    if (f.dong) dongCount.set(f.dong, (dongCount.get(f.dong) || 0) + 1);
  }
  const dongs = [...dongCount.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'));

  return `<!DOCTYPE html><html lang="ko"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>${title} - yositong</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}"><meta property="og:url" content="${url}">
<meta property="og:image" content="https://yositong.com/assets/og-image.png">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="https://yositong.com/assets/og-image.png">
${jsonLD(sido, sigungu, total, url, slug, sidoSlug)}
<link rel="stylesheet" href="/assets/directory.css">${regionCSS()}
</head><body>
${nav()}
<section class="region-hero"><div class="region-hero-inner">
<h1>${sido} ${sigungu} 요양보호사 구인구직</h1>
<p>${sido} ${sigungu} 지역 장기요양기관 총 ${total.toLocaleString()}곳. 집 근처 요양원·방문요양센터를 찾아보세요.</p>
<div class="region-stats">
<div class="region-stat"><div class="num">${total.toLocaleString()}</div><div class="label">전체 시설</div></div>
<div class="region-stat"><div class="num">${care.toLocaleString()}</div><div class="label">요양원</div></div>
<div class="region-stat"><div class="num">${home.toLocaleString()}</div><div class="label">방문요양</div></div>
<div class="region-stat"><div class="num">${day.toLocaleString()}</div><div class="label">주야간보호</div></div>
</div></div></section>
<main class="main-content">
${regionJobs.length ? `<section class="jobs-live">
<h2>${sido} ${sigungu} 구인공고 <span class="jobs-live-n">${regionJobs.length}건</span></h2>
<p class="jobs-live-note">한국사회보장정보원 사회복지시설 구인정보 기준입니다. 접수 마감일이 지나지 않은 공고만 싣고, 요양보호 관련 공고를 먼저 보여줍니다.</p>
<div class="job-cards">${renderJobs(regionJobs)}</div>
</section>` : ''}
<section class="jobs-section" id="jobs-section">
<h2><img src="/assets/icons/briefcase.svg" alt="" style="width:20px;height:20px;vertical-align:middle;margin-right:6px">${sido} ${sigungu}에서 요양보호사를 찾고 계신가요?</h2>
<p class="jobs-cta-lead">이 페이지는 <strong>${sido} ${sigungu}에서 요양보호사 일자리를 찾는 분들</strong>이 검색으로 들어오는 곳입니다. 구인 중인 시설이라면 공고를 <strong>무료로</strong> 올리실 수 있습니다.</p>
<a href="${JOB_POST_FORM_URL}" class="jobs-cta-btn"${JOB_POST_FORM_URL.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>구인공고 무료 등록하기</a>
<p class="jobs-cta-note">등록은 무료이며, 검토 후 해당 지역 페이지에 게시됩니다. 사업자등록이나 회원가입 없이 신청하실 수 있습니다.</p>
</section>
${dongs.length >= 2 ? `<div class="dong-block">
<h2>${sigungu} 읍·면·동별 요양보호사 일자리</h2>
<p class="dong-lead">출퇴근 거리가 곧 시급입니다. 특히 방문요양은 이동 시간이 무급인 경우가 많아, <strong>${sigungu} 안에서도 집에서 가까운 동네</strong>부터 보는 쪽이 빠릅니다. 동네를 누르면 그곳 기관만 남습니다.</p>
<div class="dong-links">
<button class="dong-chip active" data-dong="">${sigungu} 전체 <span class="nb-count">${total}곳</span></button>
${dongs.map(([d, n]) => `<button class="dong-chip" data-dong="${esc(d)}">${esc(d)} <span class="nb-count">${n}곳</span></button>`).join('')}
</div>
</div>` : ''}
<div class="tab-bar" id="tab-bar">
<button class="tab-btn active" data-tab="care">요양원 (${care})</button>
<button class="tab-btn" data-tab="home">방문요양 (${home})</button>
<button class="tab-btn" data-tab="day">주야간보호 (${day})</button>
${other>0?`<button class="tab-btn" data-tab="other">기타 (${other})</button>`:''}
</div>
<div class="tab-content active" id="tab-care"><div class="fclt-list">${renderCards(careList,18)}</div>${careList.length>18?`<button class="show-more-btn" data-tab="care">더보기 (${careList.length-18}곳 더)</button>`:''}</div>
<div class="tab-content" id="tab-home"><div class="fclt-list">${renderCards(homeList,18)}</div>${homeList.length>18?`<button class="show-more-btn" data-tab="home">더보기 (${homeList.length-18}곳 더)</button>`:''}</div>
<div class="tab-content" id="tab-day"><div class="fclt-list">${renderCards(dayList,18)}</div>${dayList.length>18?`<button class="show-more-btn" data-tab="day">더보기 (${dayList.length-18}곳 더)</button>`:''}</div>
${other>0?`<div class="tab-content" id="tab-other"><div class="fclt-list">${renderCards(otherList,18)}</div>${otherList.length>18?`<button class="show-more-btn" data-tab="other">더보기 (${otherList.length-18}곳 더)</button>`:''}</div>`:''}
${neighbors.length>0?`<div class="neighbors"><h2>${sido} 인근 지역 시설</h2><div class="neighbor-links">${neighbors.map(n=>`<a href="/regions/${n.slug}" class="neighbor-link">${n.sigungu} <span class="nb-count">${n.total}곳</span></a>`).join('')}</div></div>`:''}
<div class="seo-block">
<h2>${sido} ${sigungu} 요양시설 분포 한눈에</h2>
<p>${openingParagraph(sido, sigungu, total, care, home, day, profile)}</p>
${distributionTable(care, home, day, other, total)}
<h2 style="margin-top:32px">${sido} ${sigungu} 요양보호사 자주 묻는 질문</h2>
${faqBlock(sido, sigungu)}
</div></main>
${footer()}
<script>
(function(){
var tabBar=document.getElementById('tab-bar');
tabBar.addEventListener('click',function(e){var b=e.target.closest('.tab-btn');if(!b)return;tabBar.querySelectorAll('.tab-btn').forEach(function(x){x.classList.remove('active')});b.classList.add('active');document.querySelectorAll('.tab-content').forEach(function(c){c.classList.remove('active')});document.getElementById('tab-'+b.dataset.tab).classList.add('active')});
var allF=${allFac};
var TABNAME={care:'요양원',home:'방문요양',day:'주야간보호',other:'기타'};
function card(f){var sc=f.primarySlug||'other',th=(f.typeNames||[]).slice(0,3).map(function(t){return'<span class="fclt-type-tag '+sc+'">'+he(t)+'</span>'}).join(''),ds=f.designatedDate?f.designatedDate.slice(0,4)+'.'+f.designatedDate.slice(4,6)+'.'+f.designatedDate.slice(6,8):'';return'<div class="fclt-card"><h3>'+he(f.name)+'</h3><div class="fclt-meta"><img src="/assets/icons/pin.svg" alt="" loading="lazy" decoding="async">'+he(f.address||'')+'</div>'+(ds?'<div class="fclt-meta"><img src="/assets/icons/calendar.svg" alt="" loading="lazy" decoding="async">지정일 '+ds+'</div>':'')+'<div class="fclt-types">'+th+'</div></div>'}
document.querySelectorAll('.show-more-btn').forEach(function(btn){btn.addEventListener('click',function(){var t=this.dataset.tab;document.querySelector('#tab-'+t+' .fclt-list').innerHTML=(allF[t]||[]).map(card).join('');this.remove()})});
/* 읍면동 칩: 시설 목록이 allF 로 통째로 들어와 있으니 거르기만 하면 된다.
   탭 숫자도 같이 갈아 줘야 '방문요양 (183)' 인데 3개만 보이는 꼴이 안 난다. */
var chips=document.querySelectorAll('.dong-chip');
chips.forEach(function(btn){btn.addEventListener('click',function(){
var d=this.dataset.dong;
chips.forEach(function(x){x.classList.remove('active')});this.classList.add('active');
['care','home','day','other'].forEach(function(t){
var box=document.querySelector('#tab-'+t+' .fclt-list');if(!box)return;
var l=(allF[t]||[]).filter(function(f){return !d||f.dong===d});
box.innerHTML=l.length?l.map(card).join(''):'<p class="dong-empty">'+he(d||'')+'에는 '+TABNAME[t]+'이(가) 없습니다.</p>';
var tb=document.querySelector('.tab-btn[data-tab="'+t+'"]');if(tb)tb.textContent=TABNAME[t]+' ('+l.length+')';
var sm=document.querySelector('#tab-'+t+' .show-more-btn');if(sm)sm.remove();
});
/* 비어 있지 않은 첫 탭으로 옮겨 준다. 안 그러면 요양원 0곳인 동네를 눌렀을 때
   빈 화면만 보이고 방문요양 15곳이 있는 줄 모른다. */
var cur=document.querySelector('.tab-btn.active');
if(cur&&((allF[cur.dataset.tab]||[]).filter(function(f){return !d||f.dong===d}).length===0)){
var hit=['care','home','day','other'].filter(function(t){return (allF[t]||[]).filter(function(f){return !d||f.dong===d}).length>0})[0];
if(hit){var b=document.querySelector('.tab-btn[data-tab="'+hit+'"]');if(b)b.click()}}
})});
function he(s){var d=document.createElement('div');d.textContent=s;return d.innerHTML}
})();
</script></body></html>`;
}

function buildSidoPage({ sido, sidoSlug, sigungus, totalAll, sidoJobs = [] }) {
  const title = `${sido} 요양보호사 구인구직 — 시군구별 요양원·방문요양 일자리`;
  const desc = `${sido} 요양보호사 구인·구직 정보. 지역 장기요양기관 총 ${totalAll.toLocaleString()}곳을 시군구별로 정리했습니다. 내 동네 요양원·방문요양·주야간보호를 골라 보세요.`;
  const url = `https://yositong.com/regions/${sidoSlug}`;

  const cards = sigungus.map(r => `<a href="/regions/${r.slug}" class="sido-card"><h3>${r.sigungu}</h3><div class="sg-count">요양원 ${r.care} · 방문요양 ${r.home} · 주야간보호 ${r.day} — 총 ${r.total}곳</div></a>`).join('\n');

  const otherSidos = SIDO_ORDER.filter(s => s !== sido).map(s => `<a href="/regions/${getSidoSlug(s)}" class="neighbor-link">${s}</a>`).join('');

  return `<!DOCTYPE html><html lang="ko"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>${title} - yositong</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}"><meta property="og:url" content="${url}">
<meta property="og:image" content="https://yositong.com/assets/og-image.png">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="https://yositong.com/assets/og-image.png">
<script type="application/ld+json">${JSON.stringify({"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"홈","item":"https://yositong.com/"},{"@type":"ListItem","position":2,"name":sido,"item":url}]})}</script>
<link rel="stylesheet" href="/assets/directory.css">${regionCSS()}
</head><body>
${nav()}
<section class="region-hero"><div class="region-hero-inner">
<h1>${sido} 요양보호사 구인구직</h1>
<p>${sido} 지역 장기요양기관 총 ${totalAll.toLocaleString()}곳 · ${sigungus.length}개 시군구</p>
<div class="region-stats">
<div class="region-stat"><div class="num">${totalAll.toLocaleString()}</div><div class="label">전체 시설</div></div>
<div class="region-stat"><div class="num">${sigungus.reduce((s,r)=>s+r.care,0).toLocaleString()}</div><div class="label">요양원</div></div>
<div class="region-stat"><div class="num">${sigungus.reduce((s,r)=>s+r.home,0).toLocaleString()}</div><div class="label">방문요양</div></div>
<div class="region-stat"><div class="num">${sigungus.reduce((s,r)=>s+r.day,0).toLocaleString()}</div><div class="label">주야간보호</div></div>
</div></div></section>
<main class="main-content">
${sidoJobs.length ? `<section class="jobs-live">
<h2>${sido} 구인공고 <span class="jobs-live-n">${sidoJobs.length}건</span></h2>
<p class="jobs-live-note">공공데이터로 들어오는 사회복지시설 공고입니다. 건수 자체는 워크넷이나 요양 전문 구인 사이트가 훨씬 많으니, 아래 시설 목록에서 집 근처 기관을 찾아 직접 전화해 보는 쪽이 빠를 수 있습니다.</p>
<div class="job-cards">${renderJobs(sidoJobs)}</div>
</section>` : ''}

<h2 style="font-size:22px;font-weight:700;margin:0 0 20px">${sido} 시군구별 시설 현황</h2>
<div class="sido-grid">${cards}</div>

<div class="seo-block">
<h2>${sido}에서 요양보호사 일자리 찾는 법</h2>
<p>${sido} 지역에는 ${sigungus.length}개 시군구에 장기요양기관이 총 <strong>${totalAll.toLocaleString()}곳</strong> 있습니다. 요양원 ${sigungus.reduce((s,r)=>s+r.care,0).toLocaleString()}곳, 방문요양 ${sigungus.reduce((s,r)=>s+r.home,0).toLocaleString()}곳, 주야간보호 ${sigungus.reduce((s,r)=>s+r.day,0).toLocaleString()}곳입니다.</p>
<p>시설이 많은 곳부터 보시려면 ${sigungus.slice(0,3).map(r=>`<a href="/regions/${r.slug}">${r.sigungu}(${r.total.toLocaleString()}곳)</a>`).join(', ')} 순입니다. 다만 <strong>집에서 가까운 곳</strong>이 오래 다니기에는 더 중요합니다. 특히 방문요양은 이동 시간이 무급인 경우가 많아 거리가 곧 시급입니다(<a href="/방문요양-시급-vs-요양원-월급-비교">시급 vs 월급 비교</a>).</p>
<p>같은 자격증이어도 요양원·방문요양·주야간보호는 하루가 전혀 다릅니다. 어디가 몸이 힘들고 어디가 소득이 흔들리는지는 <a href="/요양보호사-업무강도-실제로-어떨까-현장-목소리로">하는 일과 업무강도 비교</a>에 정리했습니다. 지원 전에 <a href="/요양보호사-이력서-쓰는법">이력서 예시</a>와 <a href="/요양보호사-면접-질문-답변">면접 질문 12개</a>를 먼저 보시면 좋습니다.</p>
</div>

<div class="region-faq">
<h2>${sido} 요양보호사 자주 묻는 질문</h2>
<details class="faq-item"><summary>${sido} 요양보호사 시급은 얼마인가요?</summary><p>근무처에 따라 갈립니다. 방문요양은 시급 15,500~17,500원대, 요양원 정규직은 월급제로 세전 230만~280만원이 흔한 구간입니다. 2027년 최저임금이 10,700원(월 209시간 환산 223만 6,300원)이라 요양원 기본급 하단이 여기에 연동되는 경우가 많습니다. 자세한 계산은 <a href="/요양보호사-월급-실수령액-근무처별-정리">월급 실수령액</a>을 보세요.</p></details>
<details class="faq-item"><summary>${sido}에서 요양보호사 구인공고는 어디서 보나요?</summary><p>위 공고 영역에 ${sido} 지역 공고를 표시합니다. 다만 공공데이터로 들어오는 사회복지시설 공고라 건수가 많지 않습니다. 공고 수만 놓고 보면 워크넷이나 요양 전문 구인 사이트가 훨씬 많으니, 이 페이지는 <strong>우리 동네에 어떤 기관이 있는지</strong> 파악하는 데 쓰고 관심 가는 곳에 직접 전화해 보는 쪽이 빠릅니다.</p></details>
<details class="faq-item"><summary>자격증이 없어도 지원할 수 있나요?</summary><p>요양보호사로 일하려면 자격증이 필요합니다. 신규자는 320시간(이론 126·실기 114·현장실습 80)을 이수하고 국가시험에 합격해야 합니다. 사회복지사·간호조무사 자격이 있으면 40~50시간으로 줄어듭니다. 교육비는 국민내일배움카드로 상당 부분 지원받을 수 있습니다(<a href="/내일배움카드-요양보호사-신청-방법">요양보호사 국비지원</a>).</p></details>
<details class="faq-item"><summary>${sido} 어느 시군구에 일자리가 많나요?</summary><p>시설 수가 많은 곳이 일자리도 많은 편입니다. ${sido}에서는 ${sigungus.slice(0,3).map(r=>`${r.sigungu} ${r.total.toLocaleString()}곳`).join(', ')} 순입니다. 다만 경쟁도 같이 많으니, 집에서 가까운 중소 규모 기관을 함께 보시는 편이 낫습니다.</p></details>
<details class="faq-item"><summary>50대·60대도 취업이 되나요?</summary><p>됩니다. 요양보호사는 중장년층이 주력인 직종이고 국민내일배움카드도 연령 상한이 없습니다. 다만 첫 직장을 체력에 맞게 고르는 것이 오래 다니는 데 결정적입니다(<a href="/50대-60대-요양보호사-취업-가이드">50대·60대 취업 가이드</a>).</p></details>
</div>

<div class="neighbors" style="margin-top:48px"><h2>다른 시도 보기</h2><div class="neighbor-links">${otherSidos}</div></div>
</main>
${footer()}
</body></html>`;
}


// ═══════════════════════════════════
// /regions 허브 — 전국 시군구 전체 목록
// ═══════════════════════════════════
function buildRegionsHub({ sidoGroups }) {
  const title = '지역별 요양보호사 구인구직 — 전국 시군구 요양원·방문요양 일자리';
  const desc = '전국 17개 시도 시군구별 요양보호사 일자리와 장기요양기관(요양원·방문요양·주야간보호) 현황을 한눈에. 내 지역을 골라 바로 확인하세요.';
  const url = 'https://yositong.com/regions';

  const sidoList = SIDO_ORDER.filter(s => (sidoGroups[s] || []).length > 0);
  const grandTotal = sidoList.reduce(
    (sum, s) => sum + (sidoGroups[s] || []).reduce((a, r) => a + r.total, 0), 0);
  const sigunguCount = sidoList.reduce((sum, s) => sum + (sidoGroups[s] || []).length, 0);

  const blocks = sidoList.map(sido => {
    const list = (sidoGroups[sido] || [])
      .slice()
      .sort((a, b) => a.sigungu.localeCompare(b.sigungu, 'ko'));
    const sidoTotal = list.reduce((a, r) => a + r.total, 0);
    const links = list.map(r =>
      `<a href="/regions/${r.slug}" class="neighbor-link">${esc(r.sigungu)} <span class="nb-count">${r.total}곳</span></a>`
    ).join('');
    return `<div class="neighbors" style="margin-top:32px">
<h2><a href="/regions/${getSidoSlug(sido)}" style="color:inherit;text-decoration:none">${esc(sido)}</a> <span style="font-size:14px;font-weight:400;color:#666">${list.length}개 시군구 · ${sidoTotal.toLocaleString()}곳</span></h2>
<div class="neighbor-links">${links}</div></div>`;
  }).join('\n');

  const itemList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": title,
    "itemListElement": sidoList.map((sido, i) => ({
      "@type": "ListItem",
      "position": i + 1,
      "name": sido,
      "item": `https://yositong.com/regions/${getSidoSlug(sido)}/`
    }))
  };
  const crumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "홈", "item": "https://yositong.com/" },
      { "@type": "ListItem", "position": 2, "name": "지역별", "item": url }
    ]
  };

  return `<!DOCTYPE html><html lang="ko"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<meta name="naver-site-verification" content="9ebf50acfe0237b4f8f418e1224d4f59264fdd31" />
<meta name="naver-site-verification" content="b0bb10d2d3505f81ed288420c1c9f1dc435ddb0c" />
<meta name="google-site-verification" content="AdSJSnhdDNb6-WjWRbwJnLZmjcQASaWJbDRN36i4DXk" />
<title>${title} - yositong</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}"><meta property="og:url" content="${url}">
<meta property="og:image" content="https://yositong.com/assets/og-image.png">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="https://yositong.com/assets/og-image.png">
<script type="application/ld+json">${JSON.stringify(crumb)}</script>
<script type="application/ld+json">${JSON.stringify(itemList)}</script>
<link rel="stylesheet" href="/assets/directory.css">${regionCSS()}
</head><body>
${nav()}
<section class="region-hero"><div class="region-hero-inner">
<h1>지역별 요양보호사 구인구직</h1>
<p>전국 ${sidoList.length}개 시도 · ${sigunguCount}개 시군구 · 장기요양기관 ${grandTotal.toLocaleString()}곳</p>
<div class="region-stats">
<div class="region-stat"><div class="num">${sidoList.length}</div><div class="label">시도</div></div>
<div class="region-stat"><div class="num">${sigunguCount}</div><div class="label">시군구</div></div>
<div class="region-stat"><div class="num">${grandTotal.toLocaleString()}</div><div class="label">전체 시설</div></div>
</div></div></section>
<main class="main-content">
<div class="seo-block">
<h2>내 지역부터 확인하세요</h2>
<p>요양보호사 일자리는 전국 공고를 훑는 것보다 <strong>집에서 가까운 기관</strong>을 먼저 보는 쪽이 빠릅니다. 출퇴근 거리가 근무 지속에 큰 영향을 주기 때문입니다. 아래에서 내 시군구를 고르면 해당 지역의 요양원·방문요양센터·주야간보호센터 현황과 채용 정보를 함께 볼 수 있습니다.</p>
</div>
${blocks}
<div class="seo-block" style="margin-top:48px">
<h2>지역을 고를 때 보면 좋은 것</h2>
<p>같은 시군구 안에서도 시설 유형에 따라 근무 형태가 많이 다릅니다. <strong>요양원(입소)</strong>은 교대 근무가 기본이고 야간 근무가 들어갑니다. <strong>방문요양</strong>은 이동이 많은 대신 시간 조절이 비교적 자유롭습니다. <strong>주야간보호</strong>는 낮 시간대 고정 근무가 많습니다. 지역 페이지에서 유형별 시설 수를 먼저 보고, 내 생활 패턴에 맞는 쪽이 많은 지역을 고르는 것이 좋습니다.</p>
</div>
</main>
${footer()}
</body></html>`;
}

// ─── 한글 slug 감시 ─────────────────────────────────────────────────
// region-romanize.js 의 변환표에 없는 지명이 들어오면 한글 폴더가 그대로
// 만들어진다(2026-06 데이터의 세종 어진동·한솔동이 그랬다). 한글 경로는
// Vercel 리다이렉트에서 퍼센트 인코딩 문제를 일으키니 즉시 드러나게 한다.
{
  const { readdirSync } = await import('fs');
  const bad = readdirSync(new URL('../regions/', import.meta.url))
    .filter(n => /[가-힣]/.test(n));
  if (bad.length) {
    console.log('\n⚠️  한글 slug 폴더가 생겼다 — region-romanize.js 에 지명을 추가할 것:');
    bad.forEach(n => console.log('   regions/' + n));
  } else {
    console.log('\n✓ 한글 slug 폴더 없음');
  }
}
