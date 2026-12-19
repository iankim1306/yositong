/**
 * region-romanize.js
 *
 * 한글 시도/시군구 → 영문 slug 매핑 (Revised Romanization 기준)
 *
 * 사용법:
 *   import { getSidoSlug, getSigunguSlug, getRegionSlug } from './region-romanize.js';
 *   getSidoSlug('서울')          // 'seoul'
 *   getSigunguSlug('서울','강남구') // 'gangnam-gu'
 *   getRegionSlug('서울','강남구') // 'seoul-gangnam-gu'
 */

// ─── 시도 영문 ───
export const SIDO_SLUGS = {
  '서울': 'seoul',
  '부산': 'busan',
  '대구': 'daegu',
  '인천': 'incheon',
  '광주': 'gwangju',
  '대전': 'daejeon',
  '울산': 'ulsan',
  '세종': 'sejong',
  '경기': 'gyeonggi',
  '강원': 'gangwon',
  '충북': 'chungbuk',
  '충남': 'chungnam',
  '전북': 'jeonbuk',
  '전남': 'jeonnam',
  '경북': 'gyeongbuk',
  '경남': 'gyeongnam',
  '제주': 'jeju',
};

// ─── 시도 한글명 (정식) ───
export const SIDO_KOREAN = {
  'seoul': '서울특별시',
  'busan': '부산광역시',
  'daegu': '대구광역시',
  'incheon': '인천광역시',
  'gwangju': '광주광역시',
  'daejeon': '대전광역시',
  'ulsan': '울산광역시',
  'sejong': '세종특별자치시',
  'gyeonggi': '경기도',
  'gangwon': '강원특별자치도',
  'chungbuk': '충청북도',
  'chungnam': '충청남도',
  'jeonbuk': '전북특별자치도',
  'jeonnam': '전라남도',
  'gyeongbuk': '경상북도',
  'gyeongnam': '경상남도',
  'jeju': '제주특별자치도',
};

// ─── 시군구 영문 (시도별) ───
export const SIGUNGU_SLUGS = {
  // ━━━ 서울 (25구) ━━━
  '서울': {
    '강남구': 'gangnam-gu', '강동구': 'gangdong-gu', '강북구': 'gangbuk-gu',
    '강서구': 'gangseo-gu', '관악구': 'gwanak-gu', '광진구': 'gwangjin-gu',
    '구로구': 'guro-gu', '금천구': 'geumcheon-gu', '노원구': 'nowon-gu',
    '도봉구': 'dobong-gu', '동대문구': 'dongdaemun-gu', '동작구': 'dongjak-gu',
    '마포구': 'mapo-gu', '서대문구': 'seodaemun-gu', '서초구': 'seocho-gu',
    '성동구': 'seongdong-gu', '성북구': 'seongbuk-gu', '송파구': 'songpa-gu',
    '양천구': 'yangcheon-gu', '영등포구': 'yeongdeungpo-gu', '용산구': 'yongsan-gu',
    '은평구': 'eunpyeong-gu', '종로구': 'jongno-gu', '중구': 'jung-gu',
    '중랑구': 'jungnang-gu',
  },
  // ━━━ 부산 (16구군) ━━━
  '부산': {
    '강서구': 'gangseo-gu', '금정구': 'geumjeong-gu', '기장군': 'gijang-gun',
    '남구': 'nam-gu', '동구': 'dong-gu', '동래구': 'dongnae-gu',
    '부산진구': 'busanjin-gu', '북구': 'buk-gu', '사상구': 'sasang-gu',
    '사하구': 'saha-gu', '서구': 'seo-gu', '수영구': 'suyeong-gu',
    '연제구': 'yeonje-gu', '영도구': 'yeongdo-gu', '중구': 'jung-gu',
    '해운대구': 'haeundae-gu',
  },
  // ━━━ 대구 (9구군) ━━━
  '대구': {
    '군위군': 'gunwi-gun', '남구': 'nam-gu', '달서구': 'dalseo-gu',
    '달성군': 'dalseong-gun', '동구': 'dong-gu', '북구': 'buk-gu',
    '서구': 'seo-gu', '수성구': 'suseong-gu', '중구': 'jung-gu',
  },
  // ━━━ 인천 (10구군) ━━━
  '인천': {
    '강화군': 'ganghwa-gun', '계양구': 'gyeyang-gu', '남동구': 'namdong-gu',
    '동구': 'dong-gu', '미추홀구': 'michuhol-gu', '부평구': 'bupyeong-gu',
    '서구': 'seo-gu', '연수구': 'yeonsu-gu', '옹진군': 'ongjin-gun',
    '중구': 'jung-gu',
  },
  // ━━━ 광주 (5구) ━━━
  '광주': {
    '광산구': 'gwangsan-gu', '남구': 'nam-gu', '동구': 'dong-gu',
    '북구': 'buk-gu', '서구': 'seo-gu',
  },
  // ━━━ 대전 (5구) ━━━
  '대전': {
    '대덕구': 'daedeok-gu', '동구': 'dong-gu', '서구': 'seo-gu',
    '유성구': 'yuseong-gu', '중구': 'jung-gu',
  },
  // ━━━ 울산 (5구군) ━━━
  '울산': {
    '남구': 'nam-gu', '동구': 'dong-gu', '북구': 'buk-gu',
    '울주군': 'ulju-gun', '중구': 'jung-gu',
  },
  // ━━━ 세종 (읍면동) ━━━
  '세종': {
    '고운동': 'goun-dong', '금남면': 'geumnam-myeon', '나성동': 'naseong-dong',
    '대평동': 'daepyeong-dong', '도담동': 'dodam-dong', '반곡동': 'bangok-dong',
    '보람동': 'boram-dong', '부강면': 'bugang-myeon', '산울동': 'sanul-dong',
    '새롬동': 'saerom-dong', '소담동': 'sodam-dong', '소정면': 'sojeong-myeon',
    '아름동': 'areum-dong', '연동면': 'yeondong-myeon', '연서면': 'yeonseo-myeon',
    '장군면': 'janggun-myeon', '전동면': 'jeondong-myeon', '전의면': 'jeonui-myeon',
    '조치원읍': 'jochiwon-eup', '종촌동': 'jongchon-dong',
    // 2026-12-19 추가. 2026-06 데이터에서 새로 등장. 빠져 있으면 한글 slug 폴더가
    // 그대로 만들어진다(세종은 동이 시군구 자리에 온다). 반기마다 새 동이 생길 수
    // 있으니 빌드 후 regions/ 에 한글 폴더가 없는지 확인할 것.
    '어진동': 'eojin-dong', '한솔동': 'hansol-dong',
  },
  // ━━━ 경기 (31시군) ━━━
  '경기': {
    '가평군': 'gapyeong-gun', '고양시': 'goyang-si', '과천시': 'gwacheon-si',
    '광명시': 'gwangmyeong-si', '광주시': 'gwangju-si', '구리시': 'guri-si',
    '군포시': 'gunpo-si', '김포시': 'gimpo-si', '남양주시': 'namyangju-si',
    '동두천시': 'dongducheon-si', '부천시': 'bucheon-si', '성남시': 'seongnam-si',
    '수원시': 'suwon-si', '시흥시': 'siheung-si', '안산시': 'ansan-si',
    '안성시': 'anseong-si', '안양시': 'anyang-si', '양주시': 'yangju-si',
    '양평군': 'yangpyeong-gun', '여주시': 'yeoju-si', '연천군': 'yeoncheon-gun',
    '오산시': 'osan-si', '용인시': 'yongin-si', '의왕시': 'uiwang-si',
    '의정부시': 'uijeongbu-si', '이천시': 'icheon-si', '파주시': 'paju-si',
    '평택시': 'pyeongtaek-si', '포천시': 'pocheon-si', '하남시': 'hanam-si',
    '화성시': 'hwaseong-si',
  },
  // ━━━ 강원 (18시군) ━━━
  '강원': {
    '강릉시': 'gangneung-si', '고성군': 'goseong-gun', '동해시': 'donghae-si',
    '삼척시': 'samcheok-si', '속초시': 'sokcho-si', '양구군': 'yanggu-gun',
    '양양군': 'yangyang-gun', '영월군': 'yeongwol-gun', '원주시': 'wonju-si',
    '인제군': 'inje-gun', '정선군': 'jeongseon-gun', '철원군': 'cheorwon-gun',
    '춘천시': 'chuncheon-si', '태백시': 'taebaek-si', '평창군': 'pyeongchang-gun',
    '홍천군': 'hongcheon-gun', '화천군': 'hwacheon-gun', '횡성군': 'hoengseong-gun',
  },
  // ━━━ 충북 (11시군) ━━━
  '충북': {
    '괴산군': 'goesan-gun', '단양군': 'danyang-gun', '보은군': 'boeun-gun',
    '영동군': 'yeongdong-gun', '옥천군': 'okcheon-gun', '음성군': 'eumseong-gun',
    '제천시': 'jecheon-si', '증평군': 'jeungpyeong-gun', '진천군': 'jincheon-gun',
    '청주시': 'cheongju-si', '충주시': 'chungju-si',
  },
  // ━━━ 충남 (15시군) ━━━
  '충남': {
    '계룡시': 'gyeryong-si', '공주시': 'gongju-si', '금산군': 'geumsan-gun',
    '논산시': 'nonsan-si', '당진시': 'dangjin-si', '보령시': 'boryeong-si',
    '부여군': 'buyeo-gun', '서산시': 'seosan-si', '서천군': 'seocheon-gun',
    '아산시': 'asan-si', '예산군': 'yesan-gun', '천안시': 'cheonan-si',
    '청양군': 'cheongyang-gun', '태안군': 'taean-gun', '홍성군': 'hongseong-gun',
  },
  // ━━━ 전북 (14시군) ━━━
  '전북': {
    '고창군': 'gochang-gun', '군산시': 'gunsan-si', '김제시': 'gimje-si',
    '남원시': 'namwon-si', '무주군': 'muju-gun', '부안군': 'buan-gun',
    '순창군': 'sunchang-gun', '완주군': 'wanju-gun', '익산시': 'iksan-si',
    '임실군': 'imsil-gun', '장수군': 'jangsu-gun', '전주시': 'jeonju-si',
    '정읍시': 'jeongeup-si', '진안군': 'jinan-gun',
  },
  // ━━━ 전남 (22시군) ━━━
  '전남': {
    '강진군': 'gangjin-gun', '고흥군': 'goheung-gun', '곡성군': 'gokseong-gun',
    '광양시': 'gwangyang-si', '구례군': 'gurye-gun', '나주시': 'naju-si',
    '담양군': 'damyang-gun', '목포시': 'mokpo-si', '무안군': 'muan-gun',
    '보성군': 'boseong-gun', '순천시': 'suncheon-si', '신안군': 'sinan-gun',
    '여수시': 'yeosu-si', '영광군': 'yeonggwang-gun', '영암군': 'yeongam-gun',
    '완도군': 'wando-gun', '장성군': 'jangseong-gun', '장흥군': 'jangheung-gun',
    '진도군': 'jindo-gun', '함평군': 'hampyeong-gun', '해남군': 'haenam-gun',
    '화순군': 'hwasun-gun',
  },
  // ━━━ 경북 (22시군) ━━━
  '경북': {
    '경산시': 'gyeongsan-si', '경주시': 'gyeongju-si', '고령군': 'goryeong-gun',
    '구미시': 'gumi-si', '김천시': 'gimcheon-si', '문경시': 'mungyeong-si',
    '봉화군': 'bonghwa-gun', '상주시': 'sangju-si', '성주군': 'seongju-gun',
    '안동시': 'andong-si', '영덕군': 'yeongdeok-gun', '영양군': 'yeongyang-gun',
    '영주시': 'yeongju-si', '영천시': 'yeongcheon-si', '예천군': 'yecheon-gun',
    '울릉군': 'ulleung-gun', '울진군': 'uljin-gun', '의성군': 'uiseong-gun',
    '청도군': 'cheongdo-gun', '청송군': 'cheongsong-gun', '칠곡군': 'chilgok-gun',
    '포항시': 'pohang-si',
  },
  // ━━━ 경남 (18시군) ━━━
  '경남': {
    '거제시': 'geoje-si', '거창군': 'geochang-gun', '고성군': 'goseong-gun',
    '김해시': 'gimhae-si', '남해군': 'namhae-gun', '밀양시': 'miryang-si',
    '사천시': 'sacheon-si', '산청군': 'sancheong-gun', '양산시': 'yangsan-si',
    '의령군': 'uiryeong-gun', '진주시': 'jinju-si', '창녕군': 'changnyeong-gun',
    '창원시': 'changwon-si', '통영시': 'tongyeong-si', '하동군': 'hadong-gun',
    '함안군': 'haman-gun', '함양군': 'hamyang-gun', '합천군': 'hapcheon-gun',
  },
  // ━━━ 제주 (2시) ━━━
  '제주': {
    '서귀포시': 'seogwipo-si', '제주시': 'jeju-si',
  },
};

// ─── 헬퍼 ───
export function getSidoSlug(sido) {
  return SIDO_SLUGS[sido] || sido.toLowerCase();
}

export function getSigunguSlug(sido, sigungu) {
  const map = SIGUNGU_SLUGS[sido];
  if (map && map[sigungu]) return map[sigungu];
  // fallback: 그대로 소문자 + 하이픈
  return sigungu.toLowerCase().replace(/\s+/g, '-');
}

export function getRegionSlug(sido, sigungu) {
  return `${getSidoSlug(sido)}-${getSigunguSlug(sido, sigungu)}`;
}

// ─── 역방향: slug → 한글 ───
const _reverseCache = {};
export function slugToKorean(slug) {
  if (Object.keys(_reverseCache).length === 0) {
    for (const [sido, sidoSlug] of Object.entries(SIDO_SLUGS)) {
      _reverseCache[sidoSlug] = { sido, sigungu: '' };
      const sgMap = SIGUNGU_SLUGS[sido] || {};
      for (const [sg, sgSlug] of Object.entries(sgMap)) {
        _reverseCache[`${sidoSlug}-${sgSlug}`] = { sido, sigungu: sg };
      }
    }
  }
  return _reverseCache[slug] || null;
}

// 시도 목록 (순서 보장)
export const SIDO_ORDER = [
  '서울', '경기', '인천', '부산', '대구', '광주', '대전', '울산', '세종',
  '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'
];
