import '../greatschools-map.js';

const host = document.querySelector('#belton-greatschools-map');
const center = [31.056, -97.4645];
const leaflet = import('/_next/static/chunks/leaflet-src-Ct8E_Ymf.js').catch(() => {});

function gradeNumber(grade) {
  if (/^(?:PK|PRE[- ]?K)$/i.test(grade)) return -1;
  return grade.toUpperCase() === 'K' ? 0 : Number(grade);
}

function gradeLevels(grades) {
  const levels = new Set();
  for (const [, first, last = first] of grades.matchAll(/\b(PRE[- ]?K|PK|K|1[0-2]|[1-9])\b(?:\s*[-–—]\s*(PRE[- ]?K|PK|K|1[0-2]|[1-9])\b)?/gi)) {
    for (let grade = gradeNumber(first); grade <= gradeNumber(last); grade++) {
      levels.add(grade < 0 ? 'p' : grade <= 5 ? 'e' : grade <= 8 ? 'm' : 'h');
    }
  }
  return [...levels];
}

async function loadSchools({ signal }) {
  const request = fetch('/api/areas/belton/schools', {
    cache: 'no-store',
    signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
  });
  const [response] = await Promise.all([request, leaflet]);
  if (!response.ok) throw new Error('Belton school directory is unavailable');
  const data = await response.json();
  if (data.status !== 'ready' || !Array.isArray(data.schools)) {
    throw new Error('Invalid Belton school directory response');
  }
  return data.schools.map(school => ({
    name: school.name,
    type: school.type,
    grades: school.grades || '',
    gradeLevels: gradeLevels(school.grades || ''),
    street: school.street ?? school.address,
    city: school.city,
    state: school.state,
    zip: school.zip,
    point: [school.lat, school.lng],
    profileUrl: school.url,
  }));
}

function showMap() {
  host.replaceChildren();
  window.mountGreatSchoolsMap(host, {
    mode: 'directory',
    city: 'Belton',
    center,
    loadSchools,
    tiles: {
      url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    },
    attribution: {
      url: 'https://www.greatschools.org/',
      logoUrl: '/images/greatschools-logo.png',
      notice: `School data provided by GreatSchools.org © ${new Date().getFullYear()}. All rights reserved.`,
      directoryUrl: 'https://www.greatschools.org/best-schools/texas/belton',
      directoryLabel: 'GreatSchools directory',
    },
  });
}

const observer = new IntersectionObserver(entries => {
  if (entries.some(entry => entry.isIntersecting)) {
    observer.disconnect();
    showMap();
  }
}, { rootMargin: '200px' });
observer.observe(host);
