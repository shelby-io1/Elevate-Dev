import { query } from '../config/db.js';

const internships = [
  // AI & Data
  ['Artificial Intelligence (AI)', 'ai', 'AI & Data', 'Learn AI fundamentals, machine learning, and neural networks.', 'img-ai.png'],
  ['Python Programming', 'python-programming', 'AI & Data', 'Learn Python from basics to advanced programming concepts.', 'img-python.png'],
  ['Data Science', 'data-science', 'AI & Data', 'Analyze data, build models, and extract insights from complex datasets.', 'img-datascience.png'],
  ['Data Analytics', 'data-analytics', 'AI & Data', 'Transform raw data into meaningful insights and visualizations.', 'img-dataanalytics.png'],
  ['Generative AI', 'generative-ai', 'AI & Data', 'Build with LLMs, prompt engineering, and generative AI tooling.', 'img-generativeai.png'],
  // Software & Cloud
  ['Full Stack development', 'full-stack-development', 'Software & Cloud', 'Master frontend and backend technologies for complete web solutions.', 'img-fullstack.png'],
  ['Frontend development', 'frontend-development', 'Software & Cloud', 'Build responsive, interactive web interfaces with modern frameworks.', 'img-frontend.png'],
  ['Backend development', 'backend-development', 'Software & Cloud', 'Design APIs, databases, and server-side application logic.', 'img-backend.png'],
  ['Java programming', 'java-programming', 'Software & Cloud', 'Master Java programming for enterprise and mobile applications.', 'img-java.png'],
  ['Cloud (AWS/Azure)', 'cloud-aws-azure', 'Software & Cloud', 'Deploy and scale applications on leading cloud platforms.', 'img-cloud.png'],
  ['DevOps', 'devops', 'Software & Cloud', 'Automate CI/CD pipelines, containers, and infrastructure.', 'img-devops.png'],
  ['Cyber Security', 'cyber-security', 'Software & Cloud', 'Protect networks and systems from cyber threats and security breaches.', 'img-cybersecurity.png'],
  // Design & Business
  ['UI/UX Design', 'ui-ux-design', 'Design & Business', 'Design user-centered interfaces and experiences that convert.', 'img-uiux.png'],
  ['Digital Marketing', 'digital-marketing', 'Design & Business', 'Grow brands with SEO, social, and performance marketing.', 'img-digitalmarketing.png'],
  ['Stock Market Trading and Analysis', 'stock-market-trading', 'Design & Business', 'Learn market analysis, trading strategies, and portfolio building.', 'img-stockmarket.png'],
  ['AutoCAD', 'autocad', 'Design & Business', 'Create precise 2D and 3D technical drawings with AutoCAD.', 'img-autocad.png'],
  // Emerging Tech
  ['IOT', 'iot', 'Emerging Tech', 'Connect devices, sensors, and systems with the Internet of Things.', 'img-iot.png'],
  ['Blockchain', 'blockchain', 'Emerging Tech', 'Understand distributed ledgers, smart contracts, and Web3.', 'img-blockchain.png'],
  ['Prompt Engineering', 'prompt-engineering', 'Emerging Tech', 'Craft effective prompts to get the best out of AI models.', 'img-prompt.png'],
  ['Robotics and Automation', 'robotics-and-automation', 'Emerging Tech', 'Build and program robots and automated systems.', 'img-robotics.png'],
];

const courses = [
  // Data & AI
  ['Data Science', 'data-science-course', 'Data & AI Training', 'Master statistics, ML, and storytelling with data.', 'img-datascience.png', 8, 14999, 4999],
  ['Data Analytics', 'data-analytics-course', 'Data & AI Training', 'Clean, analyze, and visualize data for business decisions.', 'img-dataanalytics.png', 6, 11999, 4499],
  ['Generative AI', 'generative-ai-course', 'Data & AI Training', 'Build production-ready GenAI applications with LLMs.', 'img-generativeai.png', 8, 17999, 7499],
  ['Machine Learning', 'machine-learning-course', 'Data & AI Training', 'Design and train self-learning models for real problems.', 'img-ml.png', 8, 14999, 5999],
  ['Python', 'python-course', 'Data & AI Training', 'Go from basics to automation with Python.', 'img-python.png', 4, 8999, 2999],
  ['Prompt Engineering', 'prompt-engineering-course', 'Data & AI Training', 'Master advanced prompting, agents, and AI workflows.', 'img-prompt.png', 4, 7499, 2399],
  // Engineering & Cloud
  ['Full Stack Web Dev', 'full-stack-course', 'Engineering & Cloud Training', 'Ship complete web apps: React, Node, and databases.', 'img-fullstack.png', 12, 17999, 7499],
  ['Frontend', 'frontend-course', 'Engineering & Cloud Training', 'Build modern UIs with HTML, CSS, and React.', 'img-frontend.png', 6, 11999, 4499],
  ['Backend', 'backend-course', 'Engineering & Cloud Training', 'APIs, databases, and server architecture.', 'img-backend.png', 8, 13499, 5099],
  ['Java', 'java-course', 'Engineering & Cloud Training', 'Enterprise and mobile development with Java.', 'img-java.png', 6, 10499, 3899],
  ['Cloud Computing', 'cloud-course', 'Engineering & Cloud Training', 'AWS/Azure fundamentals to deployment.', 'img-cloud.png', 8, 14999, 5999],
  ['DevOps', 'devops-course', 'Engineering & Cloud Training', 'CI/CD, Docker, Kubernetes, and automation.', 'img-devops.png', 8, 16499, 6599],
  // Design & Product
  ['UI/UX', 'uiux-course', 'Design & Product Training', 'Design systems, wireframes, and user research.', 'img-uiux.png', 6, 11999, 4499],
  ['Digital Marketing', 'digital-marketing-course', 'Design & Product Training', 'SEO, social media, and paid campaigns.', 'img-digitalmarketing.png', 6, 10499, 3899],
  ['Business Analytics', 'business-analytics-course', 'Design & Product Training', 'Turn metrics into strategic decisions.', 'img-dataanalytics.png', 8, 13499, 5099],
  ['AutoCAD', 'autocad-course', 'Design & Product Training', 'Professional 2D/3D drafting with AutoCAD.', 'img-autocad.png', 4, 8999, 2999],
  // Emerging & Leadership
  ['Cyber Security', 'cyber-security-course', 'Emerging & Leadership Training', 'Offensive and defensive security fundamentals.', 'img-cybersecurity.png', 8, 16499, 6599],
  ['IOT', 'iot-course', 'Emerging & Leadership Training', 'Embedded systems and smart device engineering.', 'img-iot.png', 8, 14999, 5999],
  ['Game Development', 'game-development-course', 'Emerging & Leadership Training', 'Design and build games with modern engines.', 'img-gamedev.png', 10, 17999, 7499],
  ['Blockchain', 'blockchain-course', 'Emerging & Leadership Training', 'Smart contracts, dApps, and Web3 infrastructure.', 'img-blockchain.png', 8, 19499, 8999],
  ['Stock Market', 'stock-market-course', 'Emerging & Leadership Training', 'Technical analysis and trading systems.', 'img-stockmarket.png', 6, 11999, 4499],
  ['Robotics', 'robotics-course', 'Emerging & Leadership Training', 'Robotics programming and automation systems.', 'img-robotics.png', 10, 17999, 7499],
];

for (const [title, slug, category, description, image] of internships) {
  await query(
    `INSERT INTO internship_tracks (title, slug, category, description, image)
     VALUES ($1,$2,$3,$4,$5) ON CONFLICT (slug) DO UPDATE SET title=EXCLUDED.title, category=EXCLUDED.category, description=EXCLUDED.description, image=EXCLUDED.image`,
    [title, slug, category, description, image]
  );
}
console.log(`Seeded ${internships.length} internship tracks`);

for (const [title, slug, category, description, image, dur, price, orig] of courses) {
  await query(
    `INSERT INTO courses (title, slug, category, description, image, duration_weeks, price_pkr, original_price_pkr)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (slug) DO UPDATE SET title=EXCLUDED.title, category=EXCLUDED.category, description=EXCLUDED.description, image=EXCLUDED.image, duration_weeks=EXCLUDED.duration_weeks, price_pkr=EXCLUDED.price_pkr, original_price_pkr=EXCLUDED.original_price_pkr`,
    [title, slug, category, description, image, dur, price, orig]
  );
}
console.log(`Seeded ${courses.length} courses`);

process.exit(0);
