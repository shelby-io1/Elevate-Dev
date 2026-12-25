import { query } from '../config/db.js';

export const VALID_PAGE_SLUGS = ['home', 'about', 'team', 'contact', 'privacy', 'payment'];

export const PAGE_DEFAULTS = {
  home: {
    outcomes: {
      heading: 'Proof That Learners Move Forward',
      subtitle: 'A snapshot of delivery quality, practical outcomes, and learner momentum across tracks.',
      metrics: [
        { value: '3+ Live', label: 'Projects Per Track' },
        { value: '4 Weeks', label: 'Guided Duration' },
        { value: '3 Hours', label: 'Mentor Response Window' },
        { value: '100%', label: 'Certificate Verification' },
      ],
      proofs: [
        {
          title: 'Portfolio-Focused Delivery',
          description: 'Internships are structured around practical milestones so learners leave with demonstrable project outcomes, not just theory.',
        },
        {
          title: 'Interview and Role Alignment',
          description: 'Tracks include problem-solving and communication practice that helps learners present projects confidently in applications and interviews.',
        },
        {
          title: 'Trust and Verification Layer',
          description: 'Completion records can be validated through the certificate verification system, adding credibility for recruiters and partner teams.',
        },
      ],
    },
    perspective: {
      heading: 'Industry Voice',
      subtitle: 'A short thought from industry leaders.',
      quotes: [
        { text: 'AI is like fire. It can cook your food, or it can burn down your house.', author: 'Sam Altman', role: 'CEO, OpenAI' },
        { text: 'I think it is possible for ordinary people to choose to be extraordinary.', author: 'Elon Musk', role: 'CEO, Tesla & SpaceX' },
        { text: "Success is a lousy teacher. It seduces smart people into thinking they can't lose.", author: 'Bill Gates', role: 'Co-founder, Microsoft' },
      ],
    },
    testimonials: {
      heading: 'What Our Interns Say',
      subtitle: 'Real feedback from interns across Pakistan, Afghanistan, Tajikistan & beyond.',
      items: [
        { name: 'Alex Johnson', role: "Robotics Intern, '24", location: 'Austin, USA', quote: "The autonomous robotics internship provided hands-on experience I couldn't get anywhere else. Truly training-defining." },
        { name: 'Maria Garcia', role: "Data Science Intern, '24", location: 'Madrid, Spain', quote: "ElevateDev's AI core is beyond impressive. Working with their data science team was a privilege." },
        { name: 'Sarah Chen', role: "Full Stack Intern, '24", location: 'Singapore', quote: 'The guided projects are next-level. I learned more in one cohort here than in two years of college.' },
        { name: 'Hanzala Khan', role: "Blockchain Intern, '25", location: 'Peshawar, Pakistan', quote: 'The step-by-step blockchain track turned a confusing topic into something I can actually explain and build. Highly recommended for students on a budget.' },
        { name: 'Amina Rahmonova', role: "Data Analytics Intern, '25", location: 'Dushanbe, Tajikistan', quote: "Flexible hours meant I could learn while taking care of my family. The team's detailed feedback made my resume strong enough to land a local bank job." },
      ],
    },
    faqs: {
      heading: 'Frequently Asked Questions',
      subtitle: 'Quick answers about eligibility, process, outcomes, and global participation.',
      items: [
        { question: 'Who can apply for these internships?', answer: 'Students, recent graduates, and early-career professionals can apply. Most tracks are beginner-friendly and mentor-guided, with role-based options for intermediate learners as well.' },
        { question: 'Are internships remote and accessible globally?', answer: 'Yes. The programs are designed for global access with remote-friendly delivery. Mentoring sessions and support are coordinated to help learners across different time zones.' },
        { question: 'What is the duration and weekly commitment?', answer: 'Current internship cohorts are structured as 4-week programs with guided weekly milestones. Most learners spend around 8-11 hours per week depending on the selected track.' },
        { question: 'Will I work on real projects?', answer: 'Yes. Each track includes practical deliverables and at least 3 live project components, so you can build a portfolio that is useful for applications and interviews.' },
        { question: 'Do I get mentorship and feedback?', answer: 'Absolutely. You receive mentor checkpoints, project feedback, and guidance on improving implementation quality, problem-solving approach, and presentation of outcomes.' },
        { question: 'Is a certificate provided after completion?', answer: 'Yes. Learners who complete required milestones and project submissions receive a completion certificate. Verification support is also available through the website.' },
      ],
    },
  },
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
    whatsapp: '+91 9236011887',
  },
  privacy: {
    title: 'Privacy Policy',
    last_updated: 'March 21, 2026',
    contact_email: 'hr@elevatedev.pk',
    body: '',
  },
  payment: {
    heading: 'Complete Payment & Upload Proof',
    instructions:
      'Transfer the internship registration fee using any payment method below, then upload your payment screenshot. Your Intern Portal account will be unlocked once an admin verifies and approves your payment.',
    methods: [
      {
        name: 'JazzCash',
        account_number: '0300-0000000',
        account_title: 'ElevateDev Tech',
        note: 'Send screenshot with Transaction ID',
        enabled: true,
      },
      {
        name: 'EasyPaisa',
        account_number: '0300-0000000',
        account_title: 'ElevateDev Tech',
        note: 'Send screenshot with Transaction ID',
        enabled: true,
      },
      {
        name: 'Bank Transfer (Meezan Bank)',
        account_number: 'PK00 MEZN 0000 0000 0000',
        account_title: 'ElevateDev Tech',
        note: 'Include your name or email in reference',
        enabled: true,
      },
    ],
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
  let merged;
  if (slug === 'home') {
    const def = PAGE_DEFAULTS.home;
    const src = data && typeof data === 'object' ? data : {};
    merged = {
      outcomes: { ...def.outcomes, ...(src.outcomes || {}) },
      perspective: { ...def.perspective, ...(src.perspective || {}) },
      testimonials: { ...def.testimonials, ...(src.testimonials || {}) },
      faqs: { ...def.faqs, ...(src.faqs || {}) },
    };
  } else if (slug === 'payment') {
    const def = PAGE_DEFAULTS.payment;
    const src = data && typeof data === 'object' ? data : {};
    const rawMethods = Array.isArray(src.methods) ? src.methods : def.methods;
    const methods = rawMethods
      .filter((m) => m && typeof m === 'object' && String(m.name || '').trim())
      .map((m) => ({
        name: String(m.name || '').trim(),
        account_number: String(m.account_number || '').trim(),
        account_title: String(m.account_title || '').trim(),
        note: String(m.note || '').trim(),
        enabled: m.enabled !== false,
      }));
    merged = {
      heading: typeof src.heading === 'string' && src.heading.trim() ? src.heading.trim() : def.heading,
      instructions: typeof src.instructions === 'string' ? src.instructions.trim() : def.instructions,
      methods,
    };
  } else {
    merged = { ...PAGE_DEFAULTS[slug] };
    for (const key of Object.keys(PAGE_DEFAULTS[slug])) {
      if (data && Object.prototype.hasOwnProperty.call(data, key)) {
        merged[key] = typeof data[key] === 'string' ? data[key] : String(data[key] ?? '');
      }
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
