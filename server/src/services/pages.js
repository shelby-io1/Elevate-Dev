import { query } from '../config/db.js';

export const VALID_PAGE_SLUGS = ['about', 'team', 'contact', 'privacy'];

export const PAGE_DEFAULTS = {
  about: {
    title: 'About ElevateDev',
    subtitle: 'What do we do?',
    paragraph1:
      'ElevateDev helps students and young professionals build industry-ready skills through practical, mentor-guided virtual internships.',
    paragraph2:
      'Whether you are exploring AI, full-stack development, data science, or cybersecurity, our programs focus on real projects, industry tools, and collaborative learning.',
    paragraph3:
      'From guided learning paths to portfolio-ready outcomes, ElevateDev empowers you to learn faster, gain confidence, and grow globally.',
    cta_label: 'Join on LinkedIn',
    cta_url: 'https://www.linkedin.com/company/elevatedev_official/',
    image: 'images/img-community.webp',
    community_badge: 'Join our developer community',
  },
  team: {
    badge: 'The Team Behind Every Placement Journey',
    heading: 'Small Core Team.',
    heading_accent: 'Global Career Impact.',
    intro:
      'ElevateDev operates with a focused leadership core and a wide mentor network. We design each internship around practical delivery, measurable growth, and hiring relevance.',
    stat1_value: '20+',
    stat1_label: 'Mentor Collaborators',
    stat2_value: '20+',
    stat2_label: 'Project Domains',
    stat3_value: '1000+',
    stat3_label: 'Learner Outcomes Guided',
    stat4_value: '1:1',
    stat4_label: 'Support Mindset',
    cta_heading: 'Work With A Team That Builds Confidence, Not Just Certificates',
    cta_body:
      'The strongest internship experiences are intentional, accountable, and mentor-driven. That is exactly how our team runs ElevateDev.',
  },
  contact: {
    heading: 'Connect With Us',
    subtitle:
      'Join our community and stay updated with the latest news, releases, and exclusive content.',
    channels_heading: 'Choose Your Preferred Channel',
    email: 'hr@elevatedev.pk',
    instagram_url: 'https://www.instagram.com/official_elevatedev?igsh=bTFsMzVsYjV5YXFy',
    telegram_url: 'https://t.me/elevatedev_tech',
    youtube_url: 'https://youtube.com/@elevatedevtech',
    linkedin_url: 'https://www.linkedin.com/company/elevatedev_official/',
    whatsapp_1: '+91 9236011887',
    whatsapp_2: '+91 7905385801',
  },
  privacy: {
    title: 'Privacy Policy',
    last_updated: 'March 21, 2026',
    contact_email: 'hr@elevatedev.pk',
    body: '',
  },
};

export async function getAllPages() {
  const keys = VALID_PAGE_SLUGS.map((s) => `page_${s}`);
  const r = await query('SELECT key, value FROM site_settings WHERE key = ANY($1)', [keys]);
  const stored = {};
  for (const row of r.rows) {
    const slug = row.key.replace(/^page_/, '');
    try {
      stored[slug] = JSON.parse(row.value);
    } catch {
      stored[slug] = null;
    }
  }
  const result = {};
  for (const slug of VALID_PAGE_SLUGS) {
    result[slug] = { ...PAGE_DEFAULTS[slug], ...(stored[slug] || {}) };
  }
  return result;
}

export async function savePage(slug, data) {
  if (!VALID_PAGE_SLUGS.includes(slug)) {
    throw new Error('Unknown page slug');
  }
  const merged = { ...PAGE_DEFAULTS[slug] };
  for (const key of Object.keys(PAGE_DEFAULTS[slug])) {
    if (data && Object.prototype.hasOwnProperty.call(data, key)) {
      merged[key] = typeof data[key] === 'string' ? data[key] : String(data[key] ?? '');
    }
  }
  await query(
    `INSERT INTO site_settings (key, value)
     VALUES ($1, $2)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [`page_${slug}`, JSON.stringify(merged)]
  );
  return merged;
}
