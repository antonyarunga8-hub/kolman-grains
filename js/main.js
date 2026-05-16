// ===========================
// KOLMAN GRAINS — main.js
// ===========================

// ── NAVBAR SCROLL ──
const navbar = document.getElementById('navbar');
window.addEventListener('scroll', () => {
  if (window.scrollY > 40) navbar.classList.add('scrolled');
  else navbar.classList.remove('scrolled');
});

// ── HAMBURGER MOBILE MENU ──
const hamburger = document.getElementById('hamburger');
const navLinks  = document.getElementById('navLinks');
if (hamburger && navLinks) {
  hamburger.addEventListener('click', () => {
    navLinks.classList.toggle('open');
  });
}

// ── HERO TAB SWITCHER ──
const heroData = {
  storage: {
    eyebrow: 'Store confidently without chemicals.',
    title:   'Hermetic Storage<br />Solutions™',
    desc:    'Our hermetic storage systems create an airtight, moisture-proof environment — naturally preventing insects, preserving freshness, and extending shelf life for small to large grain volumes across Africa.',
    bg:      'linear-gradient(160deg, #1a5c2b 0%, #2d8a45 40%, #0d1b0f 100%)'
  },
  monitoring: {
    eyebrow: 'Know your grain. Always.',
    title:   'IoT Grain Monitoring<br />Systems™',
    desc:    'Real-time temperature, moisture, and CO₂ tracking across all your storage units — powered by intelligent sensors and a cloud dashboard you can access from anywhere.',
    bg:      'linear-gradient(160deg, #0d2b1a 0%, #1a5c2b 50%, #0d1b0f 100%)'
  },
  analysers: {
    eyebrow: 'Precision grain quality — in the field.',
    title:   'Grain Analysers &amp;<br />Quality Kits™',
    desc:    'From O₂ analysers to moisture meters and rice quality kits — get lab-grade accuracy right at the point of harvest. Make better decisions, reduce rejection rates, and maximise commodity value.',
    bg:      'linear-gradient(160deg, #1a3a0d 0%, #2a5a1a 50%, #0d1b0f 100%)'
  },
  drying: {
    eyebrow: 'Dry faster and smarter.',
    title:   'Bubble Dryer &amp;<br />Collapsible Systems™',
    desc:    'Solar and electric grain dryers that protect your harvest from weather and contamination — delivering consistent, efficient drying that reduces losses and improves quality at scale.',
    bg:      'linear-gradient(160deg, #2a4a0a 0%, #3a6a1a 50%, #0d1b0f 100%)'
  }
};

function switchTab(tab, btn) {
  const data = heroData[tab];
  if (!data) return;

  // update text
  const eyebrow = document.getElementById('heroEyebrow');
  const title   = document.getElementById('heroTitle');
  const desc    = document.getElementById('heroDesc');
  if (eyebrow) eyebrow.textContent = data.eyebrow;
  if (title)   title.innerHTML     = data.title;
  if (desc)    desc.textContent    = data.desc;

  // update bg
  const fallback = document.getElementById('heroFallback');
  if (fallback) fallback.style.background = data.bg;

  // update active tab
  document.querySelectorAll('.hero-tab').forEach(t => t.classList.remove('active'));
  if (btn) btn.classList.add('active');
}

// ── STATS COUNTER ──
function animateCounters() {
  const counters = document.querySelectorAll('.stat-number');
  counters.forEach(counter => {
    const target = parseInt(counter.getAttribute('data-target'));
    const duration = 1800;
    const step = target / (duration / 16);
    let current = 0;
    const timer = setInterval(() => {
      current += step;
      if (current >= target) {
        counter.textContent = target;
        clearInterval(timer);
      } else {
        counter.textContent = Math.floor(current);
      }
    }, 16);
  });
}

// trigger counters when stats section is visible
const statsSection = document.querySelector('.stats-section');
let statsAnimated = false;
if (statsSection) {
  const observer = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting && !statsAnimated) {
      statsAnimated = true;
      animateCounters();
    }
  }, { threshold: 0.3 });
  observer.observe(statsSection);
}

// ── STORY CAROUSEL ──
let carouselIndex = 0;
const track = document.getElementById('carouselTrack');
const dotsContainer = document.getElementById('carouselDots');

function getVisibleCount() {
  return window.innerWidth < 768 ? 1 : window.innerWidth < 1024 ? 2 : 3;
}

function buildDots() {
  if (!track || !dotsContainer) return;
  const cards = track.querySelectorAll('.story-card');
  const visible = getVisibleCount();
  const total = Math.max(0, cards.length - visible + 1);
  dotsContainer.innerHTML = '';
  for (let i = 0; i < total; i++) {
    const dot = document.createElement('span');
    dot.className = 'c-dot' + (i === 0 ? ' active' : '');
    dot.addEventListener('click', () => goToSlide(i));
    dotsContainer.appendChild(dot);
  }
}

function goToSlide(index) {
  if (!track) return;
  const cards = track.querySelectorAll('.story-card');
  const visible = getVisibleCount();
  const max = Math.max(0, cards.length - visible);
  carouselIndex = Math.max(0, Math.min(index, max));
  const cardWidth = cards[0] ? cards[0].offsetWidth + 24 : 344; // 24 = gap
  track.style.transform = `translateX(-${carouselIndex * cardWidth}px)`;
  document.querySelectorAll('.c-dot').forEach((d, i) => {
    d.classList.toggle('active', i === carouselIndex);
  });
}

function moveCarousel(dir) {
  goToSlide(carouselIndex + dir);
}

buildDots();
window.addEventListener('resize', () => { buildDots(); goToSlide(0); });

// ── TESTIMONIALS ──
const testimonials = [
  {
    quote: '"Since switching to Kolman\'s hermetic bag system, our maize loss during storage dropped from nearly 40% to under 5%. We now sell at peak prices instead of panic-selling at harvest."',
    name:  'James Mwangi',
    org:   'Nakuru Grain Cooperative, Kenya'
  },
  {
    quote: '"The IoT monitoring dashboard gave us visibility we never had before. We caught a temperature spike early and saved an entire silo. That single alert paid for the whole system."',
    name:  'Amina Hassan',
    org:   'Kampala Grain Traders Association, Uganda'
  },
  {
    quote: '"Kolman\'s moisture analysers transformed how we grade our maize at collection points. Our export rejection rate dropped to nearly zero within the first season."',
    name:  'Samuel Odhiambo',
    org:   'East Africa Commodities Ltd, Tanzania'
  }
];

function setTestimonial(index) {
  const t = testimonials[index];
  if (!t) return;
  const quote = document.getElementById('testimonialQuote');
  const name  = document.getElementById('testimonialName');
  const org   = document.getElementById('testimonialOrg');
  if (quote) quote.textContent = t.quote;
  if (name)  name.textContent  = t.name;
  if (org)   org.textContent   = t.org;
  document.querySelectorAll('.t-dot').forEach((d, i) => {
    d.classList.toggle('active', i === index);
  });
}

// auto-rotate testimonials
let testimonialIndex = 0;
setInterval(() => {
  testimonialIndex = (testimonialIndex + 1) % testimonials.length;
  setTestimonial(testimonialIndex);
}, 5000);

// ── SCROLL REVEAL ──
const revealEls = document.querySelectorAll('.service-card, .product-card, .stat-item, .story-card');
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.style.opacity = '1';
      entry.target.style.transform = 'translateY(0)';
    }
  });
}, { threshold: 0.1 });

revealEls.forEach(el => {
  el.style.opacity = '0';
  el.style.transform = 'translateY(20px)';
  el.style.transition = 'opacity .5s ease, transform .5s ease';
  revealObserver.observe(el);
});

// ── MOBILE NAV STYLES (injected) ──
const mobileStyle = document.createElement('style');
mobileStyle.textContent = `
  @media (max-width: 768px) {
    #navLinks.open {
      display: flex !important;
      flex-direction: column;
      position: absolute;
      top: 68px; left: 0; right: 0;
      background: #fff;
      padding: 1.5rem 2rem;
      box-shadow: 0 8px 24px rgba(0,0,0,.1);
      gap: .5rem;
      z-index: 999;
    }
    #navLinks.open li a { font-size: 1rem; padding: .75rem 0; border-bottom: 1px solid #f0f0f0; }
    #navLinks.open .dropdown { display: none !important; }
  }
`;
document.head.appendChild(mobileStyle);
