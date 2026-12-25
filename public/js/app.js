        
        // ============================================
        // === COURSE LOGO CONFIGURATION ===
        // ============================================
        // Brand-icon slugs for Simple Icons, shown as small badges on program
        // cards. SVGs are self-hosted in public/images/icons/. Empty slug =>
        // letter-only fallback.
        const COURSE_LOGOS = {
            'Artificial Intelligence (AI)': 'huggingface',
            'Full Stack development': 'react',
            'Python Programming': 'python',
            'Data Science': 'pandas',
            'Data Analytics': 'looker',
            'Java programming': 'openjdk',
            'Cyber Security': 'owasp',
            'Cloud Computing (AWS/Azure)': 'googlecloud',
            'UI/UX design': 'figma',
            'Digital Marketing': 'googleads',
            'Stock Market Trading and Analysis': '',
            'AutoCAD': 'autodesk',
            'Internet of things (IOT)': 'arduino',
            'Generative AI': 'huggingface',
            'Frontend development': 'html5',
            'Backend development': 'nodedotjs',
            'DevOps': 'docker',
            'Blockchain technology': 'ethereum',
            'Prompt engineering': 'langchain',
            'Robotics and Automation': 'ros',
            'Machine Learning': 'tensorflow',
            'Python': 'python',
            'Prompt Engineering': 'langchain',
            'Full Stack Web Dev': 'react',
            'Frontend Web Dev': 'html5',
            'Backend Web Dev': 'nodedotjs',
            'Java': 'openjdk',
            'Cloud Computing': 'googlecloud',
            'UI/UX Design': 'figma',
            'Business Analytics': 'googlesheets',
            'AutoCad': 'autodesk',
            'IOT': 'arduino',
            'Game Development': 'unity',
            'Blockchain': 'ethereum',
            'Stock Market': '',
            'Robotics': 'ros'
        };

        function getCourseLogo(courseName) {
            const slug = COURSE_LOGOS[courseName];
            return slug ? 'images/icons/' + slug + '.svg' : '';
        }

        // Small logo badge markup for a course card.
        // Falls back to the course's first letter when no brand icon exists.
        function courseLogoMarkup(courseName, loading, fetchPriority) {
            const letter = (courseName || '?').trim().charAt(0).toUpperCase() || '?';
            const url = getCourseLogo(courseName);
            const img = url
                ? '<img src="' + url + '" alt="' + courseName + ' logo" loading="' + loading + '" decoding="async" fetchpriority="' + fetchPriority + '" onerror="this.remove()">'
                : '';
            return '<span class="edev-card-logo-fallback">' + letter + '</span>' + img;
        }

        // ============================================
        // === CATALOG DATA (100% DB-backed) ===
        // ============================================
        // Internship tracks and training courses are managed exclusively
        // through the admin portal and served via GET /api/catalogs.
        const CATALOG_API_URL = '/api/catalogs';
        let catalogPromise = null;
        let liveCatalog = { tracks: [], courses: [] };

        function escapeCatalogHtml(value) {
            return String(value == null ? '' : value)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }

        function getCatalog() {
            if (!catalogPromise) {
                catalogPromise = fetch(CATALOG_API_URL, { credentials: 'same-origin', cache: 'no-store' })
                    .then((res) => (res.ok ? res.json() : null))
                    .then((payload) => {
                        const data = payload && payload.success && payload.data
                            ? {
                                tracks: Array.isArray(payload.data.tracks) ? payload.data.tracks.filter((t) => t.is_active !== false) : [],
                                courses: Array.isArray(payload.data.courses) ? payload.data.courses.filter((c) => c.is_active !== false) : [],
                            }
                            : { tracks: [], courses: [] };
                        liveCatalog = data;
                        return data;
                    })
                    .catch(() => {
                        liveCatalog = { tracks: [], courses: [] };
                        return liveCatalog;
                    });
            }
            return catalogPromise;
        }

        // ============================================
        
        // --- Certificate Database API Logic ---
        const VERIFICATION_API_URL = "/api/verify";

        function buildDynamicInternshipDetail(track) {
            if (!track) return null;
            return {
                title: track.title,
                summary: track.description || 'Structured, mentor-led virtual internship with hands-on project deliverables.',
                duration: '4 Weeks',
                mode: 'Virtual',
                effort: '6-8 hrs/week',
                mentor: 'Mentor guidance + doubt support',
                points: [
                    `Core ${track.category || 'domain'} foundations and workflows`,
                    'Hands-on project milestones with mentor feedback',
                    'Portfolio-ready deliverable and verified certificate',
                ],
            };
        }

        function buildDynamicCareerDetail(course) {
            if (!course) return null;
            const origPrice = course.original_price_pkr
                ? 'PKR ' + Number(course.original_price_pkr).toLocaleString('en-US')
                : '—';
            const discPrice = course.price_pkr
                ? 'PKR ' + Number(course.price_pkr).toLocaleString('en-US')
                : 'Free';
            const dur = course.duration_weeks ? `${course.duration_weeks} Weeks` : 'Flexible';
            return {
                title: course.title,
                summary: course.description || 'Hands-on, mentor-led training course designed to build practical career skills.',
                salary: origPrice,
                jobs: discPrice,
                growth: dur,
                experience: 'Live Classes',
                master: [
                    `Core concepts & practical workflows in ${course.title}`,
                    `Industry tools used in ${course.category || 'modern tech'}`,
                    'Real-world guided exercises and code/project reviews',
                    'Portfolio-ready capstone deliverable',
                ],
                checklist: [
                    `Create one ${course.title} case-study project`,
                    'Participate in live Q&A and mentor feedback sessions',
                    'Track measurable results and impact storytelling',
                    'Build a portfolio and resume aligned to this track',
                ],
            };
        }

        let activeInternshipTitle = '';
        let internshipInfoEventsBound = false;
        let activeCareerTitle = '';
        let careerInfoEventsBound = false;
        let internshipsGridBuilt = false;
        let careersGridBuilt = false;
        let homeCatalogBuilt = false;
        const SCROLL_STORE_KEY = 'decodeLabsRouteScrollY';
        let scrollSaveTimer = null;
        let lastSavedRouteKey = '';
        let lastSavedY = -1;
        let internshipsSearchTerm = '';
        let openCourseSelectorOnInternshipsRoute = false;

        // Jump instantly (ignores CSS `scroll-behavior: smooth`) for route changes.
        function instantScrollTo(top, left = 0) {
            const root = document.documentElement;
            const prev = root.style.scrollBehavior;
            root.style.scrollBehavior = 'auto';
            window.scrollTo(left, top);
            root.style.scrollBehavior = prev;
        }

        function getRouteFromPathname() {
            let fileName = (window.location.pathname.split('/').pop() || '').toLowerCase();
            if (fileName.endsWith('.html')) {
                fileName = fileName.replace('.html', '');
            }
            if (fileName === '' || fileName === '/') return '#home';
            
            const routeMap = {
                'internships': '#internships',
                'training': '#training-courses',
                'training-courses': '#training-courses',
                'contact': '#contact-us',
                'privacy': '#privacy-policy',
                'about': '#about-us',
                'team': '#team',
                'verification': '#verification'
            };
            return routeMap[fileName] || '#home';
        }

        function getCurrentRouteKey() {
            return window.location.hash || getRouteFromPathname();
        }

        function loadScrollMap() {
            try {
                const raw = sessionStorage.getItem(SCROLL_STORE_KEY);
                return raw ? JSON.parse(raw) : {};
            } catch (error) {
                return {};
            }
        }

        function saveScrollMap(scrollMap) {
            try {
                sessionStorage.setItem(SCROLL_STORE_KEY, JSON.stringify(scrollMap));
            } catch (error) {
                // Ignore storage failures and keep navigation smooth.
            }
        }

        function saveCurrentRouteScrollPosition() {
            const scrollMap = loadScrollMap();
            const routeKey = getCurrentRouteKey();
            const currentY = window.scrollY;
            scrollMap[routeKey] = currentY;
            saveScrollMap(scrollMap);
            lastSavedRouteKey = routeKey;
            lastSavedY = currentY;
        }

        function setRouteScrollPosition(routeHash, scrollY = 0) {
            const routeKey = routeHash || '#home';
            const scrollMap = loadScrollMap();
            scrollMap[routeKey] = scrollY;
            saveScrollMap(scrollMap);
        }

        function scheduleCurrentRouteScrollSave() {
            if (scrollSaveTimer) return;

            scrollSaveTimer = setTimeout(() => {
                scrollSaveTimer = null;
                const routeKey = getCurrentRouteKey();
                const currentY = window.scrollY;

                if (routeKey === lastSavedRouteKey && Math.abs(currentY - lastSavedY) < 24) {
                    return;
                }

                saveCurrentRouteScrollPosition();
            }, 180);
        }

        function restoreRouteScrollPosition(routeHash, { isInitialLoad = false, forceTop = true } = {}) {
            const routeKey = routeHash || '#home';
            const scrollMap = loadScrollMap();
            const hasSavedPosition = Object.prototype.hasOwnProperty.call(scrollMap, routeKey);

            if (!isInitialLoad && forceTop) {
                instantScrollTo(0);
                return;
            }

            if (!forceTop) {
                return;
            }

            if (hasSavedPosition) {
                instantScrollTo(scrollMap[routeKey]);
                return;
            }

            instantScrollTo(0);
        }

        function filterInternshipCards(searchTerm = '') {
            const normalizedTerm = (searchTerm || '').toLowerCase().trim();
            internshipsSearchTerm = normalizedTerm;

            const cards = document.querySelectorAll('#internships-grid .internship-list-card');
            const tracks = document.querySelectorAll('#internships-grid .internship-track-block');
            const statusEl = document.getElementById('internships-search-status');
            const emptyStateEl = document.getElementById('internships-empty-state');

            let visibleCount = 0;
            cards.forEach((card) => {
                const title = (card.querySelector('h3')?.textContent || '').toLowerCase();
                const summary = (card.querySelector('p.text-gray-300')?.textContent || '').toLowerCase();
                const isMatch = !normalizedTerm || title.includes(normalizedTerm) || summary.includes(normalizedTerm);

                card.classList.toggle('hidden', !isMatch);
                if (isMatch) visibleCount += 1;
            });

            tracks.forEach((track) => {
                const visibleCardsInTrack = track.querySelectorAll('.internship-list-card:not(.hidden)').length;
                track.classList.toggle('hidden', visibleCardsInTrack === 0);
            });

            if (emptyStateEl) {
                emptyStateEl.classList.toggle('hidden', visibleCount !== 0);
            }

            if (statusEl) {
                if (!normalizedTerm) {
                    statusEl.textContent = '';
                } else {
                    statusEl.textContent = `${visibleCount} result${visibleCount === 1 ? '' : 's'} found`;
                }
            }
        }

        function getCourseRecommendation(goal, interest, time) {
            const tracks = liveCatalog.tracks || [];
            if (!tracks.length) {
                return {
                    title: 'No programs published yet',
                    reason: 'No internship programs are currently available. Check back soon.',
                    alternatives: [],
                    scorePercent: 0,
                    fitTags: [],
                    empty: true
                };
            }

            const interestKeywords = {
                'software': ['software', 'cloud', 'web', 'full stack', 'frontend', 'backend', 'devops', 'java', 'cyber'],
                'ai-data': ['ai', 'data', 'python', 'machine learning', 'ml', 'prompt', 'generative'],
                'design': ['design', 'ui', 'ux', 'marketing', 'business', 'stock', 'cad'],
                'emerging': ['emerging', 'iot', 'blockchain', 'robot', 'game', 'web3']
            };
            const keywords = interestKeywords[interest] || [];

            const scoredCourses = tracks
                .map((track) => {
                    const haystack = `${track.title || ''} ${track.category || ''} ${track.description || ''}`.toLowerCase();
                    let score = 4;
                    if (keywords.some((kw) => haystack.includes(kw))) score += 5;
                    if (goal === 'ai' && /ai|data|ml|prompt/.test(haystack)) score += 3;
                    if (goal === 'placement' || goal === 'projects') score += 2;
                    return { title: track.title, score };
                })
                .sort((a, b) => b.score - a.score);

            const topCourse = scoredCourses[0];
            const alternatives = scoredCourses.slice(1, 3).map((course) => course.title);
            const maxScore = 12;
            const scorePercent = Math.max(42, Math.min(99, Math.round(((topCourse.score || 0) / maxScore) * 100)));
            const fitTags = [
                `Goal: ${goal.replace('-', ' ')}`,
                `Interest: ${interest.replace('-', ' ')}`,
                `Time: ${time}`
            ];
            const reason = `Matched to your goal (${goal.replace('-', ' ')}), interest in ${interest.replace('-', ' ')}, and ${time} weekly availability.`;

            return {
                title: topCourse.title,
                reason,
                alternatives,
                scorePercent,
                fitTags,
                empty: false
            };
        }

        function setupCourseSelector() {
            const goalSelect = document.getElementById('course-selector-goal');
            const interestSelect = document.getElementById('course-selector-interest');
            const timeSelect = document.getElementById('course-selector-time');
            const recommendBtn = document.getElementById('course-selector-recommend-btn');
            const resetBtn = document.getElementById('course-selector-reset-btn');
            const resultBox = document.getElementById('course-selector-result');
            const courseName = document.getElementById('course-selector-course-name');
            const courseReason = document.getElementById('course-selector-course-reason');
            const viewBtn = document.getElementById('course-selector-view-btn');
            const alternativesBox = document.getElementById('course-selector-alt-list');
            const scoreFill = document.getElementById('course-selector-score-fill');
            const scoreValue = document.getElementById('course-selector-score-value');
            const fitList = document.getElementById('course-selector-fit-list');

            if (!goalSelect || !interestSelect || !timeSelect || !recommendBtn || !resultBox || !courseName || !courseReason) return;

            const renderRecommendation = () => {
                const goal = goalSelect.value;
                const interest = interestSelect.value;
                const time = timeSelect.value;
                const recommendation = getCourseRecommendation(goal, interest, time);

                courseName.textContent = recommendation.title;
                courseReason.textContent = recommendation.reason;
                if (scoreFill) scoreFill.style.width = `${recommendation.scorePercent || 0}%`;
                if (scoreValue) scoreValue.textContent = `${recommendation.scorePercent || 0}%`;
                if (fitList) {
                    fitList.innerHTML = (recommendation.fitTags || [])
                        .map((tag) => `<span class="course-selector-fit-chip">${tag}</span>`)
                        .join('');
                }
                if (alternativesBox) {
                    alternativesBox.innerHTML = recommendation.alternatives
                        .map((title) => `<button type="button" class="course-selector-alt-btn" data-course-title="${title}">Try ${title}</button>`)
                        .join('');
                }
                resultBox.classList.remove('hidden');
            };

            recommendBtn.addEventListener('click', renderRecommendation);

            if (resetBtn) {
                resetBtn.addEventListener('click', () => {
                    goalSelect.value = 'placement';
                    interestSelect.value = 'software';
                    timeSelect.value = 'medium';
                    if (alternativesBox) alternativesBox.innerHTML = '';
                    if (fitList) fitList.innerHTML = '';
                    if (scoreFill) scoreFill.style.width = '0%';
                    if (scoreValue) scoreValue.textContent = '0%';
                    resultBox.classList.add('hidden');
                });
            }

            [goalSelect, interestSelect, timeSelect].forEach((selectEl) => {
                selectEl.addEventListener('change', renderRecommendation);
            });

            // Show an immediate recommendation so users get guidance without extra clicks.
            renderRecommendation();

            if (viewBtn) {
                viewBtn.addEventListener('click', () => {
                    openInternshipDetail(courseName.textContent || 'Artificial Intelligence (AI)');
                });
            }

            if (alternativesBox) {
                alternativesBox.addEventListener('click', (event) => {
                    const choiceBtn = event.target.closest('.course-selector-alt-btn');
                    if (!choiceBtn) return;
                    openInternshipDetail(choiceBtn.dataset.courseTitle || 'Artificial Intelligence (AI)');
                });
            }
        }

        function normalizeInternshipTitle(title) {
            return (title || '').toLowerCase().replace(/\s+/g, ' ').trim();
        }

        function getInternshipDetailByTitle(title) {
            const key = normalizeInternshipTitle(title);
            if (!key) return null;
            const match = (liveCatalog.tracks || []).find((t) => normalizeInternshipTitle(t.title) === key);
            return buildDynamicInternshipDetail(match);
        }

        function normalizeCareerTitle(title) {
            return (title || '').toLowerCase().replace(/\s+/g, ' ').trim();
        }

        function getCareerDetailByTitle(title) {
            const key = normalizeCareerTitle(title);
            if (!key) return null;
            const match = (liveCatalog.courses || []).find((c) => normalizeCareerTitle(c.title) === key);
            return buildDynamicCareerDetail(match);
        }

        function renderInternshipDetail(title) {
            const detail = getInternshipDetailByTitle(title) || buildDynamicInternshipDetail((liveCatalog.tracks || [])[0]);
            if (!detail) return;

            const titleEl = document.getElementById('internship-detail-title');
            const summaryEl = document.getElementById('internship-detail-summary');
            const durationEl = document.getElementById('internship-detail-duration');
            const modeEl = document.getElementById('internship-detail-mode');
            const effortEl = document.getElementById('internship-detail-effort');
            const mentorEl = document.getElementById('internship-detail-mentor');
            const pointsEl = document.getElementById('internship-detail-points');
            const includesEl = document.getElementById('internship-detail-includes');

            if (titleEl) titleEl.textContent = detail.title;
            if (summaryEl) summaryEl.textContent = detail.summary;
            if (durationEl) durationEl.textContent = '4 Weeks';
            if (modeEl) modeEl.textContent = 'Virtual';
            if (effortEl) effortEl.textContent = detail.effort;
            if (mentorEl) mentorEl.textContent = 'Mentor guidance + doubt support';

            if (pointsEl) {
                pointsEl.innerHTML = '';
                detail.points.forEach((point) => {
                    const li = document.createElement('li');
                    li.textContent = point;
                    pointsEl.appendChild(li);
                });
            }

            if (includesEl) {
                includesEl.innerHTML = '';
                const includes = [
                    '4-week structured roadmap with milestone checkpoints',
                    'Virtual sessions with mentor guidance and doubt support',
                    `${detail.effort} focused practical learning commitment`,
                    'Project deliverable review with improvement feedback'
                ];
                includes.forEach((item) => {
                    const li = document.createElement('li');
                    li.textContent = item;
                    includesEl.appendChild(li);
                });
            }

            const applyEl = document.getElementById('internship-detail-apply');
            if (applyEl) {
                applyEl.setAttribute('href', 'apply.html?type=internship&title=' + encodeURIComponent(detail.title));
                applyEl.setAttribute('target', '_self');
                applyEl.setAttribute('data-title', detail.title);
            }
        }

        function openInternshipDetail(title) {
            activeInternshipTitle = title || activeInternshipTitle;
            renderInternshipDetail(activeInternshipTitle);
            saveCurrentRouteScrollPosition();
            setRouteScrollPosition('#internship-detail', 0);
            window.location.hash = '#internship-detail';
        }

        function renderCareerDetail(title) {
            const detail = getCareerDetailByTitle(title) || buildDynamicCareerDetail((liveCatalog.courses || [])[0]);
            if (!detail) return;

            const titleEl = document.getElementById('career-detail-title');
            const summaryEl = document.getElementById('career-detail-summary');
            const salaryEl = document.getElementById('career-detail-salary');
            const jobsEl = document.getElementById('career-detail-jobs');
            const growthEl = document.getElementById('career-detail-growth');
            const experienceEl = document.getElementById('career-detail-experience');
            const masterEl = document.getElementById('career-detail-master');
            const checklistEl = document.getElementById('career-detail-checklist');
            const matchLinkEl = document.getElementById('career-detail-match-link');

            if (titleEl) titleEl.textContent = detail.title;
            if (summaryEl) summaryEl.textContent = detail.summary;
            if (salaryEl) salaryEl.textContent = detail.salary;
            if (jobsEl) jobsEl.textContent = detail.jobs;
            if (growthEl) growthEl.textContent = detail.growth;
            if (experienceEl) experienceEl.textContent = detail.experience;

            if (masterEl) {
                masterEl.innerHTML = '';
                detail.master.forEach((item) => {
                    const li = document.createElement('li');
                    li.textContent = item;
                    masterEl.appendChild(li);
                });
            }

            if (checklistEl) {
                checklistEl.innerHTML = '';
                const checklist = [
                    `Create one ${detail.title} case-study project`,
                    'Practice role-specific interview and problem rounds',
                    'Track measurable results and impact storytelling',
                    'Build a portfolio and resume aligned to this role'
                ];
                checklist.forEach((item) => {
                    const li = document.createElement('li');
                    li.textContent = item;
                    checklistEl.appendChild(li);
                });
            }

            if (matchLinkEl) {
                matchLinkEl.textContent = 'Apply Now';
                matchLinkEl.setAttribute('href', 'apply.html');
                matchLinkEl.setAttribute('target', '_self');
                matchLinkEl.setAttribute('data-title', detail.title);
                matchLinkEl.onclick = null;
            }
        }

        function openCareerDetail(title) {
            activeCareerTitle = title || activeCareerTitle;
            renderCareerDetail(activeCareerTitle);
            saveCurrentRouteScrollPosition();
            setRouteScrollPosition('#training-detail', 0);
            window.location.hash = '#training-detail';
        }

        function setupInternshipInfoButtons() {
            const cards = document.querySelectorAll('.career-card');
            cards.forEach((card) => {
                const titleElement = card.querySelector('h3');
                if (!titleElement) return;

                const programTitle = titleElement.textContent.trim();
                if (!getInternshipDetailByTitle(programTitle)) return;
                if (card.querySelector('.internship-info-btn')) return;

                card.style.position = 'relative';

                const infoBtn = document.createElement('button');
                infoBtn.type = 'button';
                infoBtn.className = 'internship-info-btn';
                infoBtn.textContent = 'i';
                infoBtn.setAttribute('aria-label', `Learn more about ${programTitle}`);
                infoBtn.dataset.programTitle = programTitle;
                card.appendChild(infoBtn);
            });

            if (!internshipInfoEventsBound) {
                document.addEventListener('click', (event) => {
                    const infoBtn = event.target.closest('.internship-info-btn');
                    if (!infoBtn) return;

                    event.preventDefault();
                    event.stopPropagation();
                    openInternshipDetail(infoBtn.dataset.programTitle || 'Artificial Intelligence (AI)');
                });
                internshipInfoEventsBound = true;
            }
        }

        function setupCareerInfoButtons() {
            const cards = document.querySelectorAll('.career-card');
            cards.forEach((card) => {
                const titleElement = card.querySelector('h3');
                if (!titleElement) return;

                const careerTitle = titleElement.textContent.trim();
                if (!getCareerDetailByTitle(careerTitle)) return;
                if (card.querySelector('.career-info-btn')) return;

                card.style.position = 'relative';

                const infoBtn = document.createElement('button');
                infoBtn.type = 'button';
                infoBtn.className = 'career-info-btn';
                infoBtn.textContent = 'i';
                infoBtn.setAttribute('aria-label', `Career details for ${careerTitle}`);
                infoBtn.dataset.careerTitle = careerTitle;
                card.appendChild(infoBtn);
            });

            if (!careerInfoEventsBound) {
                document.addEventListener('click', (event) => {
                    const infoBtn = event.target.closest('.career-info-btn, .training-enroll-btn');
                    if (!infoBtn) return;

                    event.preventDefault();
                    event.stopPropagation();
                    openCareerDetail(infoBtn.dataset.careerTitle || 'Data Science');
                });
                careerInfoEventsBound = true;
            }
        }

        let scene, camera, renderer, clock;
        let shapes = [];
        // Keep a lightweight mouse object so the rest of the app works without Three.js.
        let mouse = { x: 0, y: 0 };
        let robot; // Variable to hold our robot

        // --- NEW: Modal 3D Scene Variables ---
        let modalScene, modalCamera, modalRenderer, modalRobot, modalClock;
        let modalAnimationId; // To stop the animation loop

        function init() {
            // Get the container
            const container = document.getElementById('canvas-container');
            if (!container) return; // Exit if container not found

            // --- Clock (for time-based animation) ---
            clock = new THREE.Clock();

            // --- Scene ---
            scene = new THREE.Scene();

            // --- Camera ---
            camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
            camera.position.z = 10;

            // --- Renderer ---
            renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); // alpha:true for transparent bg
            renderer.setSize(window.innerWidth, window.innerHeight);
            renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
            container.appendChild(renderer.domElement);

            // --- Lights ---
            const ambientLight = new THREE.AmbientLight(0x404040, 2); // soft white light
            scene.add(ambientLight);
            
            const pointLight = new THREE.PointLight(0x06b6d4, 3, 100); // Cyan light
            pointLight.position.set(5, 5, 5);
            scene.add(pointLight);

            const pointLight2 = new THREE.PointLight(0xffffff, 1, 100); // White light
            pointLight2.position.set(-5, -5, 5);
            scene.add(pointLight2);

            // --- Create Shapes (Robots/Tech Elements) ---
            const materials = [
                new THREE.MeshStandardMaterial({ 
                    color: 0x06b6d4, // Cyan
                    metalness: 0.8,
                    roughness: 0.2
                }),
                new THREE.MeshStandardMaterial({ 
                    color: 0x94a3b8, // Slate
                    metalness: 0.9, 
                    roughness: 0.4
                }),
                new THREE.MeshStandardMaterial({ 
                    color: 0xffffff, // White
                    metalness: 0.5, 
                    roughness: 0.1
                })
            ];

            const geometries = [
                new THREE.IcosahedronGeometry(0.5, 0), // Crystal shape
                new THREE.BoxGeometry(0.8, 0.8, 0.8),    // Cube
                new THREE.TorusKnotGeometry( 0.3, 0.1, 100, 16 ) // Tech knot
            ];

            // Create 30 random shapes
            for (let i = 0; i < 30; i++) {
                const geometry = geometries[Math.floor(Math.random() * geometries.length)];
                const material = materials[Math.floor(Math.random() * materials.length)];
                const mesh = new THREE.Mesh(geometry, material);

                // Random positions in a 3D space
                mesh.position.set(
                    (Math.random() - 0.5) * 20,
                    (Math.random() - 0.5) * 20,
                    (Math.random() - 0.5) * 20
                );

                // Random rotations
                mesh.rotation.set(
                    Math.random() * Math.PI,
                    Math.random() * Math.PI,
                    Math.random() * Math.PI
                );

                // Random scale
                const scale = Math.random() * 0.5 + 0.5;
                mesh.scale.set(scale, scale, scale);
                
                scene.add(mesh);
                shapes.push(mesh);
            }

            // --- Create Robot ---
            robot = createRobot();
            robot.position.set(0, 0, 5); // Start it in front of the camera
            scene.add(robot);

            // --- Event Listeners ---
            window.addEventListener('resize', onWindowResize, false);
            document.addEventListener('mousemove', onMouseMove, false);

            // Start animation loop
            animate();
        }

        // --- NEW: Initialize Modal 3D Scene ---
        function initModalScene() {
            const container = document.getElementById('robot-viewport');
            if (!container || container.childElementCount > 0) {
                // Already initialized or container not found
                return;
            }

            modalClock = new THREE.Clock();
            
            // Scene
            modalScene = new THREE.Scene();
            modalScene.background = new THREE.Color(0x0f172a); // bg-slate-900

            // Camera
            const aspect = container.clientWidth / container.clientHeight;
            modalCamera = new THREE.PerspectiveCamera(50, aspect, 0.1, 100);
            modalCamera.position.z = 4;
            
            // Renderer
            modalRenderer = new THREE.WebGLRenderer({ antialias: true });
            modalRenderer.setSize(container.clientWidth, container.clientHeight);
            modalRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
            container.appendChild(modalRenderer.domElement);

            // Lights
            const ambient = new THREE.AmbientLight(0x404040, 3);
            modalScene.add(ambient);
            const pointLight = new THREE.PointLight(0x06b6d4, 5, 10);
            pointLight.position.set(2, 2, 2);
            modalScene.add(pointLight);

            // Robot
            modalRobot = createRobot(); // Use the same robot creation function
            modalScene.add(modalRobot);

            // Handle resize for the modal canvas
            new ResizeObserver(() => {
                if (modalRenderer && container.clientWidth > 0 && container.clientHeight > 0) {
                    const w = container.clientWidth;
                    const h = container.clientHeight;
                    modalCamera.aspect = w / h;
                    modalCamera.updateProjectionMatrix();
                    modalRenderer.setSize(w, h);
                }
            }).observe(container);
        }

        // --- NEW: Animate Modal Scene ---
        function animateModalScene() {
            // Start the loop
            modalAnimationId = requestAnimationFrame(animateModalScene);

            if (modalRobot && modalClock && modalRenderer) {
                const elapsedTime = modalClock.getElapsedTime();
                
                // Gently rotate the robot
                modalRobot.rotation.y = elapsedTime * 0.5;

                // Render the modal scene
                modalRenderer.render(modalScene, modalCamera);
            }
        }

        // --- NEW: Stop Modal Scene ---
        function stopModalScene() {
            if (modalAnimationId) {
                cancelAnimationFrame(modalAnimationId);
                modalAnimationId = null;
            }
        }

        // --- Create Robot Function ---
        function createRobot() {
            const robotGroup = new THREE.Group();

            // Materials
            const bodyMaterial = new THREE.MeshStandardMaterial({ 
                color: 0x94a3b8, // Slate
                metalness: 0.9, 
                roughness: 0.4
            });
            const eyeMaterial = new THREE.MeshStandardMaterial({
                color: 0x06b6d4, // Cyan
                emissive: 0x06b6d4, // Make it glow
                emissiveIntensity: 3 // Brighter glow
            });

            // Head
            const headGeometry = new THREE.IcosahedronGeometry(0.4, 0);
            const head = new THREE.Mesh(headGeometry, bodyMaterial);
            head.position.y = 1;
            
            // Eye
            const eyeGeometry = new THREE.SphereGeometry(0.1, 16, 16);
            const eye = new THREE.Mesh(eyeGeometry, eyeMaterial);
            eye.position.z = 0.35; // Stick it on the front of the head
            head.add(eye);
            
            robotGroup.add(head);

            // Body
            const bodyGeometry = new THREE.CylinderGeometry(0.5, 0.5, 1.5, 32);
            const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
            robotGroup.add(body);

            // "Antenna"
            const antennaGeometry = new THREE.CylinderGeometry(0.02, 0.02, 0.5, 8);
            const antenna = new THREE.Mesh(antennaGeometry, bodyMaterial);
            antenna.position.y = 1.6; // On top of the head
            head.add(antenna);
            
            // "Antenna light"
            const antennaLight = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), eyeMaterial);
            antennaLight.position.y = 0.25; // Tip of the antenna
            antenna.add(antennaLight);

            return robotGroup;
        }

        // --- Handle Mouse Move (for 3D hover effect) ---
        function onMouseMove(event) {
            // Normalize mouse position to -1 to +1 range
            mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
            mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
        }

        // --- Handle Window Resize ---
        function onWindowResize() {
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
        }

        // --- Animation Loop ---
        function animate() {
            requestAnimationFrame(animate);

            const elapsedTime = clock.getElapsedTime(); // Get time since load

            // Animate all small shapes
            shapes.forEach(shape => {
                shape.rotation.x += 0.002;
                shape.rotation.y += 0.003;
            });

            // --- Animate Robot ---
            if (robot) {
                // 1. Make it move in a circle (patrol)
                robot.position.x = Math.sin(elapsedTime * 0.5) * 5; // 5 units radius, slow speed
                robot.position.z = Math.cos(elapsedTime * 0.5) * 5 - 3; // Move circle path back a bit
                
                // 2. Make it "bob" up and down
                robot.position.y = Math.sin(elapsedTime * 2) * 0.2; // 0.2 units up/down, faster speed

                // 3. Make its head "look" around
                if(robot.children.length > 0) {
                    robot.children[0].rotation.y = Math.sin(elapsedTime * 0.7) * 0.5; // Look left/right
                }
            }
            // --- End Robot Animation ---

            // "Hover" effect: Move camera based on mouse position
            // Lerp (linear interpolate) for smooth camera movement
            camera.position.x += (mouse.x * 2 - camera.position.x) * 0.02;
            camera.position.y += (-mouse.y * 2 - camera.position.y) * 0.02;
            camera.lookAt(scene.position); // Always look at the center

            // Render the scene
            renderer.render(scene, camera);
        }

        /*
        // --- NEW: Function to control header style (REMOVED) ---
        function updateHeaderStyle() {
            const header = document.getElementById('main-header');
            const hash = window.location.hash;
            const scrollTop = window.scrollY;

            if (!header) return; // Safety check

            // On home page, be transparent only at the very top
            if ( (hash === '#home' || hash === '') && scrollTop < 50) {
                header.classList.add('header-transparent');
                header.classList.remove('glass-card');
            } else {
                // On all other pages, or when scrolled on home, use glass-card
                header.classList.remove('header-transparent');
                header.classList.add('glass-card');
            }
        }
        */

        // --- Page Navigation JS ---
        function setupNavigation() {
            const mainContent = document.getElementById('content-wrapper');
            const internshipsPage = document.getElementById('internships-page');
            const internshipDetailPage = document.getElementById('internship-detail-page');
            const careerDetailPage = document.getElementById('career-detail-page');
            
            const viewAllBtn = document.getElementById('view-all-internships-btn'); 
            const backBtn = document.getElementById('back-btn'); // <-- This was a typo, should be back-btn-internships
            const backBtnInternships = document.getElementById('back-btn-internships'); // <-- This is the new button
            const backBtnInternshipDetail = document.getElementById('back-btn-internship-detail');

            const careersPage = document.getElementById('careers-page');
            const viewAllCareersBtn = document.getElementById('view-all-careers-btn');
            const backBtnCareers = document.getElementById('back-btn-careers');
            const backBtnCareerDetail = document.getElementById('back-btn-career-detail');

            const navHome = document.getElementById('nav-home');
            const navInternships = document.getElementById('nav-internships');
            const navCareers = document.getElementById('nav-careers');
            const navHomeMobile = document.getElementById('nav-home-mobile');
            const navInternshipsMobile = document.getElementById('nav-internships-mobile');
            const navCourseSelectorMobile = document.getElementById('nav-course-selector-mobile');
            const navCareersMobile = document.getElementById('nav-careers-mobile');
            const internshipsSelectorBtn = document.getElementById('internships-selector-btn');
            const courseSelectorSection = document.getElementById('course-selector-section');
            const internshipsSearchBtn = document.getElementById('internships-search-btn');
            const internshipsSearchPanel = document.getElementById('internships-search-panel');
            const internshipsSearchInput = document.getElementById('internships-search-input');
            const internshipsSearchClear = document.getElementById('internships-search-clear');
            
            const navVerification = document.getElementById('nav-verification');
            const navVerificationMobile = document.getElementById('nav-verification-mobile');
            const heroVerifyBtn = document.getElementById('hero-verify-btn');
            const verificationModalOverlay = document.getElementById('verification-modal-overlay');
            const closeVerificationModalTriggers = document.querySelectorAll('.verification-close-trigger');

            // --- NEW: Contact Us Page Elements ---
            const navContactUs = document.getElementById('nav-contact-us');
            const contactUsPage = document.getElementById('contact-us-page');
            const backBtnContact = document.getElementById('back-btn-contact');
            const navContactUsMobile = document.getElementById('nav-contact-us-mobile');

            // --- Mobile menu elements ---
            const mobileMenuToggle = document.getElementById('mobile-menu-toggle');
            const mobileMenu = document.getElementById('mobile-menu');
 
            // --- NEW: Privacy Policy Page Elements ---
            const privacyPolicyPage = document.getElementById('privacy-policy-page');
            const backBtnPrivacy = document.getElementById('back-btn-privacy');
            
            // --- NEW: About Us Page Elements ---
            const aboutUsPage = document.getElementById('about-us-page');
            const backBtnAbout = document.getElementById('back-btn-about');

            // --- NEW: Team Page Elements ---
            const teamPage = document.getElementById('team-page');
            const backBtnTeam = document.getElementById('back-btn-team');

            const verifyBtn = document.getElementById('verify-btn');
            const verificationResult = document.getElementById('verification-result');
            const certificateInput = document.getElementById('certificate-id');

            // --- UPDATED: Footer Link Arrays ---
            const homeFooterLinks = [
                document.getElementById('footer-main-home'),
                document.getElementById('footer-int-home'),
                document.getElementById('footer-intpage-home'),
                document.getElementById('footer-car-home'),
                document.getElementById('footer-pri-home'),
                document.getElementById('footer-abt-home'),
                document.getElementById('footer-team-home')
            ];
 
            const verificationFooterLinks = [
                document.getElementById('footer-main-verification'),
                document.getElementById('footer-int-verification'),
                document.getElementById('footer-intpage-verification'),
                document.getElementById('footer-car-verification'),
                document.getElementById('footer-pri-verification'),
                document.getElementById('footer-abt-verification'),
                document.getElementById('footer-team-verification')
            ];
 
            const internshipFooterLinks = [
                document.getElementById('footer-main-internships'),
                document.getElementById('footer-int-internships'),
                document.getElementById('footer-intpage-internships'),
                document.getElementById('footer-car-internships'),
                document.getElementById('footer-pri-internships'),
                document.getElementById('footer-abt-internships'),
                document.getElementById('footer-team-internships')
            ];
 
            const careerFooterLinks = [
                document.getElementById('footer-main-careers'),
                document.getElementById('footer-int-careers'),
                document.getElementById('footer-intpage-careers'),
                document.getElementById('footer-car-careers'),
                document.getElementById('footer-pri-careers'),
                document.getElementById('footer-abt-careers'),
                document.getElementById('footer-team-careers')
            ];
 
            const contactFooterLinks = [
                document.getElementById('footer-main-contact'),
                document.getElementById('footer-int-contact'),
                document.getElementById('footer-intpage-contact'),
                document.getElementById('footer-car-contact'),
                document.getElementById('footer-pri-contact'),
                document.getElementById('footer-abt-contact'),
                document.getElementById('footer-team-contact')
            ];
 
            // --- NEW: Privacy Policy Footer Links ---
            const privacyFooterLinks = [
                document.getElementById('footer-main-privacy'),
                document.getElementById('footer-int-privacy'),
                document.getElementById('footer-intpage-privacy'),
                document.getElementById('footer-car-privacy'),
                document.getElementById('footer-pri-privacy'),
                document.getElementById('footer-abt-privacy'),
                document.getElementById('footer-team-privacy')
            ];

            // --- NEW: About Us Footer Links ---
            const aboutUsFooterLinks = [
                document.getElementById('footer-main-about'),
                document.getElementById('footer-int-about'),
                document.getElementById('footer-intpage-about'),
                document.getElementById('footer-car-about'),
                document.getElementById('footer-pri-about'),
                document.getElementById('footer-abt-about'),
                document.getElementById('footer-team-about')
            ];

            // --- NEW: Team Footer Links ---
            const teamFooterLinks = [
                document.getElementById('footer-int-team'), 
                document.getElementById('footer-intpage-team'), 
                document.getElementById('footer-car-team'),
                document.getElementById('footer-pri-team'),
                document.getElementById('footer-abt-team'),
                document.getElementById('footer-team-team'),
                // Note: Main footer doesn't have an ID for team, we'll handle it via href selector if needed
                // or just rely on the updated HTML structure where we added IDs or Hrefs
            ];

            // --- Mobile nav helpers ---
            let mobileMenuHideTimer;

            const markMobileMenuToggle = (isOpen) => {
                if (!mobileMenuToggle) return;
                mobileMenuToggle.classList.toggle('is-open', isOpen);
                mobileMenuToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
            };

            const closeMobileMenu = () => {
                if (!mobileMenu) {
                    markMobileMenuToggle(false);
                    return;
                }

                clearTimeout(mobileMenuHideTimer);
                const alreadyHidden = mobileMenu.classList.contains('hidden');
                mobileMenu.classList.remove('is-open');
                markMobileMenuToggle(false);

                if (alreadyHidden) {
                    return;
                }

                mobileMenuHideTimer = setTimeout(() => {
                    mobileMenu.classList.add('hidden');
                }, 190);
            };

            const openMobileMenu = () => {
                if (!mobileMenu) {
                    markMobileMenuToggle(true);
                    return;
                }

                clearTimeout(mobileMenuHideTimer);
                mobileMenu.classList.remove('hidden');
                requestAnimationFrame(() => {
                    mobileMenu.classList.add('is-open');
                });
                markMobileMenuToggle(true);
            };

            const bindMobileNav = (el, handler) => {
                if (!el) return;
                el.addEventListener('click', (e) => {
                    handler(e);
                    closeMobileMenu();
                });
            };

            const goBackWithFallback = (e, fallbackHash) => {
                e.preventDefault();
                const fallbackPageMap = {
                    '#home': '/',
                    '#internships': '/internships',
                    '#training-courses': 'training.html',
                    '#contact-us': '/contact',
                    '#privacy-policy': '/privacy',
                    '#about-us': '/about',
                    '#team': '/team',
                    '#verification': '/verification'
                };
                navigateTo(fallbackPageMap[fallbackHash] || '/');
            };

            if (mobileMenuToggle && mobileMenu) {
                mobileMenuToggle.addEventListener('click', () => {
                    const isOpen = mobileMenu.classList.contains('is-open') && !mobileMenu.classList.contains('hidden');
                    if (isOpen) {
                        closeMobileMenu();
                    } else {
                        openMobileMenu();
                    }
                });

                document.addEventListener('click', (event) => {
                    if (mobileMenu.classList.contains('hidden')) return;
                    const target = event.target;
                    if (!(target instanceof Node)) return;
                    if (mobileMenu.contains(target) || mobileMenuToggle.contains(target)) return;
                    closeMobileMenu();
                });

                window.addEventListener('resize', () => {
                    if (window.innerWidth > 768) {
                        closeMobileMenu();
                    }
                });
            }

            if (internshipsSearchBtn && internshipsSearchPanel && internshipsSearchInput) {
                internshipsSearchBtn.addEventListener('click', () => {
                    internshipsSearchPanel.classList.toggle('hidden');
                    if (!internshipsSearchPanel.classList.contains('hidden')) {
                        internshipsSearchInput.focus();
                        internshipsSearchInput.select();
                    }
                });

                internshipsSearchInput.addEventListener('input', () => {
                    filterInternshipCards(internshipsSearchInput.value);
                });
            }

            if (internshipsSearchClear && internshipsSearchInput) {
                internshipsSearchClear.addEventListener('click', () => {
                    internshipsSearchInput.value = '';
                    filterInternshipCards('');
                    internshipsSearchInput.focus();
                });
            }

            if (internshipsSelectorBtn && courseSelectorSection) {
                internshipsSelectorBtn.addEventListener('click', () => {
                    const isHidden = courseSelectorSection.classList.contains('hidden');
                    courseSelectorSection.classList.toggle('hidden');
                    internshipsSelectorBtn.setAttribute('aria-expanded', isHidden ? 'true' : 'false');

                    if (isHidden) {
                        const firstSelect = courseSelectorSection.querySelector('select');
                        if (firstSelect) firstSelect.focus();
                        courseSelectorSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }
                });
            }

            const navigateTo = (path) => {
                if (!path) return;
                
                const pathToHash = {
                    '/': '#home',
                    '/internships': '#internships',
                    'training.html': '#training-courses',
                    '/training': '#training-courses',
                    '/training-courses': '#training-courses',
                    'training.html': '#training-courses',
                    '/contact': '#contact-us',
                    '/privacy': '#privacy-policy',
                    '/about': '#about-us',
                    '/team': '#team',
                    '/verification': '#verification'
                };

                if (pathToHash[path]) {
                    window.location.hash = pathToHash[path];
                } else if (path.startsWith('#')) {
                    window.location.hash = path;
                } else {
                    window.location.href = path;
                }
            };

            const openCourseSelectorPanel = () => {
                if (!courseSelectorSection) return;
                courseSelectorSection.classList.remove('hidden');
                if (internshipsSelectorBtn) internshipsSelectorBtn.setAttribute('aria-expanded', 'true');
                const firstSelect = courseSelectorSection.querySelector('select');
                if (firstSelect) firstSelect.focus();
                courseSelectorSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
            };

            const goToCourseSelector = (e) => {
                e.preventDefault();
                navigateTo('internships.html');
            };

            bindMobileNav(navCourseSelectorMobile, goToCourseSelector);

            setupCourseSelector();


            // --- Home Links ---
            const goToHome = (e) => {
                e.preventDefault();
                navigateTo('index.html');
            };
            if (navHome) navHome.addEventListener('click', goToHome);
            bindMobileNav(navHomeMobile, goToHome);
            if (backBtnInternships) backBtnInternships.addEventListener('click', (e) => goBackWithFallback(e, '#home'));
            if (backBtnCareers) backBtnCareers.addEventListener('click', (e) => goBackWithFallback(e, '#home'));
            if (backBtnContact) backBtnContact.addEventListener('click', (e) => goBackWithFallback(e, '#home'));
            if (backBtnPrivacy) backBtnPrivacy.addEventListener('click', (e) => goBackWithFallback(e, '#home'));
            if (backBtnAbout) backBtnAbout.addEventListener('click', (e) => goBackWithFallback(e, '#home'));
            if (backBtnTeam) backBtnTeam.addEventListener('click', (e) => goBackWithFallback(e, '#home'));
            
            homeFooterLinks.forEach(link => {
                if (link) link.addEventListener('click', goToHome);
            });


            // --- Internships Links ---
            const goToInternships = (e) => {
                e.preventDefault();
                navigateTo('internships.html');
            };
            if (viewAllBtn) viewAllBtn.addEventListener('click', goToInternships);
            if (navInternships) navInternships.addEventListener('click', goToInternships);
            if (backBtnInternshipDetail) backBtnInternshipDetail.addEventListener('click', (e) => goBackWithFallback(e, '#internships'));
            bindMobileNav(navInternshipsMobile, goToInternships);
            internshipFooterLinks.forEach(link => {
                if (link) link.addEventListener('click', goToInternships);
            });


            // --- Careers Links ---
            const goToCareers = (e) => {
                e.preventDefault();
                navigateTo('training.html');
            };
            if (viewAllCareersBtn) viewAllCareersBtn.addEventListener('click', goToCareers);
            if (navCareers) navCareers.addEventListener('click', goToCareers);
            if (backBtnCareerDetail) backBtnCareerDetail.addEventListener('click', (e) => goBackWithFallback(e, '#training-courses'));
            bindMobileNav(navCareersMobile, goToCareers);
            careerFooterLinks.forEach(link => {
                if (link) link.addEventListener('click', goToCareers);
            });


            // --- Contact Us Links ---
            const goToContact = (e) => {
                e.preventDefault();
                navigateTo('/contact');
            };
            if (navContactUs) navContactUs.addEventListener('click', goToContact);
            bindMobileNav(navContactUsMobile, goToContact);
            contactFooterLinks.forEach(link => {
                if (link) link.addEventListener('click', goToContact);
            });
            
            // --- Privacy Policy Links ---
            const goToPrivacy = (e) => {
                e.preventDefault();
                navigateTo('/privacy');
            };
            privacyFooterLinks.forEach(link => {
                if(link) link.addEventListener('click', goToPrivacy);
            });

            // --- NEW: About Us Links ---
            const goToAboutUs = (e) => {
                e.preventDefault();
                navigateTo('/about');
            };
            aboutUsFooterLinks.forEach(link => {
                if(link) link.addEventListener('click', goToAboutUs);
            });

            // --- NEW: Team Links ---
            const goToTeam = (e) => {
                e.preventDefault();
                navigateTo('/team');
            };
            
            // Add listener to specific IDs
            teamFooterLinks.forEach(link => {
                if(link) link.addEventListener('click', goToTeam);
            });
            
            // Add listener to any team link in nav/footer
            document.querySelectorAll('a[href="/team"]').forEach(link => {
                link.addEventListener('click', goToTeam);
            });


            // --- Verification Page Links ---
            const goToVerificationPage = (e) => {
                e.preventDefault();
                try {
                    sessionStorage.setItem('focusVerificationInputOnOpen', '1');
                } catch (error) {
                    // Ignore storage errors and continue navigation.
                }
                navigateTo('/verification');
            };
            if (navVerification) navVerification.addEventListener('click', goToVerificationPage);
            if (heroVerifyBtn) heroVerifyBtn.addEventListener('click', goToVerificationPage);
            if (navVerificationMobile) {
                navVerificationMobile.addEventListener('click', (e) => {
                    goToVerificationPage(e);
                    closeMobileMenu();
                });
            }
            verificationFooterLinks.forEach(link => {
                if (link) link.addEventListener('click', goToVerificationPage);
            });

            // Close Modal Logic
            const closeVerificationModal = () => {
                if (verificationModalOverlay) {
                    verificationModalOverlay.classList.add('hidden');
                    stopModalScene(); // Stop animation to save resources
                    if(verificationResult) verificationResult.innerHTML = '';
                    if(certificateInput) certificateInput.value = '';
                }
            };
            if (closeVerificationModalTriggers.length > 0) {
                closeVerificationModalTriggers.forEach(btn => btn.addEventListener('click', closeVerificationModal));
            }
            if (verificationModalOverlay) {
                verificationModalOverlay.addEventListener('click', (e) => {
                    if (e.target === verificationModalOverlay) {
                        closeVerificationModal();
                    }
                });
            }

            // Direct verification.html loads should always show the verification modal.
            const pathNamePop = (window.location.pathname.split('/').pop() || '').toLowerCase();
            const isVerificationFile = pathNamePop === 'verification' || pathNamePop === 'verification.html';
            if (isVerificationFile && verificationModalOverlay) {
                verificationModalOverlay.classList.remove('hidden');
                try {
                    const shouldFocusVerificationInput = sessionStorage.getItem('focusVerificationInputOnOpen') === '1';
                    if (shouldFocusVerificationInput) {
                        sessionStorage.removeItem('focusVerificationInputOnOpen');
                        if (certificateInput && window.matchMedia('(min-width: 1025px)').matches) {
                            setTimeout(() => certificateInput.focus(), 120);
                        }
                    }
                } catch (error) {
                    // Ignore storage access issues.
                }
            }

            // --- Verification Button Logic ---
            const handleVerification = async () => {
                if (!certificateInput || !verificationResult) return; 
                
                const inputId = certificateInput.value.trim().toUpperCase();
                
                if (inputId === '') {
                    verificationResult.className = 'mt-4 text-center min-h-[100px] text-yellow-400';
                    verificationResult.innerHTML = `
                        <h4 class="font-bold text-lg">Input Required</h4>
                        <p class="text-slate-200">Please enter a Certificate/Student ID.</p>
                    `;
                    return;
                }

                verificationResult.className = 'mt-4 text-center min-h-[100px] text-blue-400';
                verificationResult.innerHTML = `
                    <p class="text-slate-200 animate-pulse">Verifying <span class="font-mono text-cyan-400">${inputId}</span>...</p>
                `;

                try {
                    const response = await fetch(`${VERIFICATION_API_URL}?studentId=${encodeURIComponent(inputId)}`);
                    const result = await response.json();

                    verificationResult.className = 'mt-4 text-center min-h-[100px]'; 
                    const esc = (s) => { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; };

                    if (result.success && result.data) {
                        const data = result.data;
                        const startDate = data.startDate ? data.startDate.split('T')[0] : 'N/A';
                        const endDate = data.endDate ? data.endDate.split('T')[0] : 'N/A';

                        verificationResult.classList.add('text-green-400');
                        verificationResult.innerHTML = `
                            <h4 class="font-bold text-lg mb-2">Verified Successfully! ✅</h4>
                            <p class="text-slate-200"><strong>Name:</strong> <span class="text-white">${esc(data.fullName || data.firstName + ' ' + data.lastName)}</span></p>
                            <p class="text-slate-200"><strong>Domain:</strong> <span class="text-cyan-400">${esc(data.domain || 'N/A')}</span></p>
                            <p class="text-slate-200"><strong>Duration:</strong> <span class="text-white">${esc(startDate)}</span> to <span class="text-white">${esc(endDate)}</span></p>
                        `;
                    } else {
                        verificationResult.classList.add('text-red-400');
                        verificationResult.innerHTML = `
                            <h4 class="font-bold text-lg">Not Found ❌</h4>
                            <p class="text-slate-200">The Student ID "<span class="font-mono">${esc(inputId)}</span>" is not valid.</p>
                        `;
                    }
                } catch (error) {
                    verificationResult.className = 'mt-4 text-center min-h-[100px] text-red-400';
                    verificationResult.innerHTML = `
                        <h4 class="font-bold text-lg">Verification Error</h4>
                        <p class="text-slate-200">Could not connect to the verification server. Please try again.</p>
                    `;
                }
            };

            // Click event for verify button
            if (verifyBtn) {
                verifyBtn.addEventListener('click', handleVerification);
            }

            // Enter key event for certificate input
            if (certificateInput) {
                certificateInput.addEventListener('keypress', (event) => {
                    if (event.key === 'Enter') {
                        event.preventDefault();
                        handleVerification();
                    }
                });
            }
        }

        // --- New Hash-based Router ---
        function handleHashChange(event) {
            const isInitialLoad = !event;
            let hash = window.location.hash || getRouteFromPathname();
            if (hash === '#' || hash === '#/') hash = '#home';

            // The pre-paint route guard (inline style in each page head) has already
            // revealed the correct page before first paint. Remove it now so the
            // hash router below can toggle pages normally without fighting it.
            const routeGuard = document.getElementById('route-guard');
            if (routeGuard) routeGuard.parentNode.removeChild(routeGuard);

            const mainContent = document.getElementById('content-wrapper');
            const internshipsPage = document.getElementById('internships-page');
            const internshipDetailPage = document.getElementById('internship-detail-page');
            const careersPage = document.getElementById('careers-page');
            const careerDetailPage = document.getElementById('career-detail-page');
            const contactUsPage = document.getElementById('contact-us-page');
            const privacyPolicyPage = document.getElementById('privacy-policy-page');
            const aboutUsPage = document.getElementById('about-us-page');
            const teamPage = document.getElementById('team-page');

            const allPages = [
                { id: '#internships', el: internshipsPage },
                { id: '#internship-detail', el: internshipDetailPage },
                { id: '#training-courses', el: careersPage },
                { id: '#training-detail', el: careerDetailPage },
                { id: '#contact-us', el: contactUsPage },
                { id: '#privacy-policy', el: privacyPolicyPage },
                { id: '#about-us', el: aboutUsPage },
                { id: '#team', el: teamPage },
                { id: '#home', el: mainContent },
                { id: '#all-programs', el: mainContent }
            ];

            // Determine target page element
            let targetEl = mainContent;
            for (let page of allPages) {
                if (hash === page.id && page.el) {
                    targetEl = page.el;
                    break;
                }
            }

            // Hide all pages, then show only the target.
            // #main-header now lives outside #content-wrapper, so it stays visible
            // regardless of which page/view is shown.
            allPages.forEach(p => { if (p.el) p.el.classList.add('hidden'); });
            if (targetEl) targetEl.classList.remove('hidden');

            const preserveScrollForRoute = hash === '#internships' && openCourseSelectorOnInternshipsRoute;
            const shouldOpenVerificationModal = !window.location.hash && (window.location.pathname.split('/').pop() || '').toLowerCase() === '/verification';

            // Show the correct page based on the hash
            switch (hash) {
                case '#all-programs':
                    requestAnimationFrame(() => {
                        const allProgramsSection = document.getElementById('all-programs');
                        if (allProgramsSection) {
                            allProgramsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        } else {
                            instantScrollTo(0);
                        }
                    });
                    break;
                case '#internships':
                    if (!internshipsGridBuilt) buildInternshipsGrid();
                    setupInternshipInfoButtons();
                    filterInternshipCards(internshipsSearchTerm);
                    if (openCourseSelectorOnInternshipsRoute) {
                        const selectorSection = document.getElementById('course-selector-section');
                        const selectorBtn = document.getElementById('internships-selector-btn');
                        if (selectorSection) {
                            selectorSection.classList.remove('hidden');
                            if (selectorBtn) selectorBtn.setAttribute('aria-expanded', 'true');
                            requestAnimationFrame(() => {
                                selectorSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                const firstSelect = selectorSection.querySelector('select');
                                if (firstSelect) firstSelect.focus();

                            });
                        }
                        openCourseSelectorOnInternshipsRoute = false;
                    }
                    break;
                case '#internship-detail':
                    if (internshipDetailPage) internshipDetailPage.classList.remove('hidden');
                    renderInternshipDetail(activeInternshipTitle);
                    break;
                case '#training-courses':
                    if (careersPage) careersPage.classList.remove('hidden');
                    if (!careersGridBuilt) buildCareersGrid();
                    setupCareerInfoButtons();
                    break;
                case '#training-detail':
                    if (careerDetailPage) careerDetailPage.classList.remove('hidden');
                    renderCareerDetail(activeCareerTitle);
                    break;
                case '#contact-us':
                    if (contactUsPage) contactUsPage.classList.remove('hidden');
                    break;
                case '#privacy-policy':
                    if (privacyPolicyPage) privacyPolicyPage.classList.remove('hidden');
                    break;
                case '#about-us':
                    if (aboutUsPage) aboutUsPage.classList.remove('hidden');
                    break;
                case '#team':
                    if (teamPage) {
                        teamPage.classList.remove('hidden');
                        checkTeamAnimation(); // Trigger the fanning animation
                    }
                    break;
                case '#verification': {
                    if (mainContent) mainContent.classList.remove('hidden');
                    setupInternshipInfoButtons();
                    setupCareerInfoButtons();
                    const overlay = document.getElementById('verification-modal-overlay');
                    if (overlay) overlay.classList.remove('hidden');
                    break;
                }
                case '#home':
                default:
                    setupInternshipInfoButtons();
                    setupCareerInfoButtons();
                    break;
            }

            // Brute-force failsafe to prevent the blank screen scroll bug
            if (hash === '#home' || hash === '#all-programs' || hash === '' || hash === '#/') {
                const wrapper = document.getElementById('content-wrapper');
                if (wrapper) wrapper.classList.remove('hidden');
            }

            // Failsafe check
            setTimeout(() => {
                let anyVisible = false;
                for (let p of allPages) {
                    if (p.el && !p.el.classList.contains('hidden')) {
                        anyVisible = true; break;
                    }
                }
                const portalContainer = document.getElementById('portal-container');
                if (portalContainer && !portalContainer.classList.contains('hidden')) {
                    anyVisible = true;
                }
                
                if (!anyVisible && mainContent) {
                    mainContent.classList.remove('hidden');
                    window.location.hash = '#home';
                }
            }, 50);

            if (shouldOpenVerificationModal) {
                const overlay = document.getElementById('verification-modal-overlay');
                if (overlay) overlay.classList.remove('hidden');
            }

            requestAnimationFrame(() => {
                restoreRouteScrollPosition(hash, { isInitialLoad, forceTop: !preserveScrollForRoute });
            });
        }
        
        // --- NEW: Build Team Cards (Fanned 3D Effect) ---
        function buildTeamSection() {
            const teamMembers = [
                { name: "Johnathan Doe", image: "img-avatar1.webp" },
                { name: "Jane Smith", image: "img-avatar2.webp" },
                { name: "Peter Jones", image: "img-avatar3.webp" },
                { name: "Sarah Williams", image: "img-testimonial1.webp" },
                { name: "Michael Brown", image: "img-testimonial2.webp" },
                { name: "Emily Davis", image: "img-testimonial3.webp" },
                { name: "David Garcia", image: "img-testimonial4.webp" },
                // NEW MEMBER ADDED
                { name: "Sophia Lee", image: "img-community.webp" },
            ];

            const container = document.getElementById('team-cards-container');
            if (!container) return;

            const total = teamMembers.length;
            const centerIndex = (total - 1) / 2;

            container.innerHTML = ''; // Clear existing

            teamMembers.forEach((member, index) => {
                // Calculate position relative to center
                const distanceFromCenter = index - centerIndex;
                
                // Spread width
                const x = distanceFromCenter * 90; 
                // Arch effect (center is higher than edges)
                const y = Math.abs(distanceFromCenter) * 20; 
                // Fan rotation
                const rotate = distanceFromCenter * 8; 
                
                // Z-index: Center items on top
                const zIndex = 50 - Math.abs(index - centerIndex);

                // Create the card
                const card = document.createElement('div');
                card.className = 'team-card-item absolute w-36 h-48 md:w-48 md:h-64 rounded-xl overflow-hidden border-2 border-slate-700 bg-slate-800 shadow-xl';
                
                // Set custom properties for CSS transition
                card.style.setProperty('--tx', `${x}px`);
                card.style.setProperty('--ty', `${y}px`);
                card.style.setProperty('--tr', `${rotate}deg`);
                card.style.zIndex = zIndex;
                
                // Stagger transition
                card.style.transitionDelay = `${index * 60}ms`;

                // Add Image
                const img = document.createElement('img');
                img.src = 'images/' + member.image;
                img.alt = member.name;
                img.className = 'w-full h-full object-cover transition-transform duration-500';
                img.onerror = function() { this.src = 'images/placeholder.svg'; };

                const overlay = document.createElement('div');
                overlay.className = 'team-card-overlay';
                overlay.textContent = member.name;

                card.appendChild(img);
                card.appendChild(overlay);
                container.appendChild(card);
            });
        }

        // --- NEW: Trigger Team Animation ---
        function checkTeamAnimation() {
            const container = document.getElementById('team-cards-container');
            if (!container) return;

            const isMobileView = window.matchMedia('(max-width: 640px)').matches;
            if (isMobileView) {
                container.classList.remove('visible');
                return;
            }
            
            // Remove first to reset if coming back
            container.classList.remove('visible');
            
            // Small timeout to allow render before adding class
            setTimeout(() => {
                container.classList.add('visible');
            }, 100);
        }

        // --- Dynamic Home Page Catalog Sections (DB-only) ---
        function renderHomeInternshipCard(track) {
            const title = escapeCatalogHtml(track.title);
            const desc = escapeCatalogHtml(track.description || 'Mentor-led virtual internship with hands-on projects.');
            const cat = escapeCatalogHtml(track.category || 'Internship');
            return `
                <div class="career-card edev-card glass-card rounded-2xl shadow-xl overflow-hidden">
                    <div class="edev-card-head">
                        <span class="edev-card-logo-badge">
                            ${courseLogoMarkup(track.title, 'lazy', 'low')}
                        </span>
                        <span class="edev-card-head-tags">
                            <span class="edev-card-cat">${cat}</span>
                            <span class="edev-card-verified">&#10003; Verified</span>
                        </span>
                    </div>
                    <div class="p-6">
                        <h3 class="text-xl font-bold text-white mb-2">${title}</h3>
                        <p class="text-gray-300 mb-5 text-sm">${desc}</p>
                        <div class="edev-card-meta">
                            <span>Remote</span><span>4 Weeks</span><span>Certificate</span>
                        </div>
                        <a href="apply.html?type=internship&amp;title=${encodeURIComponent(track.title)}" data-title="${title}"
                           class="edev-card-btn mt-5 w-full font-semibold py-3 rounded-lg block text-center">
                            Apply Now
                        </a>
                    </div>
                </div>
            `;
        }

        function renderHomeCourseCard(course) {
            const title = escapeCatalogHtml(course.title);
            const desc = escapeCatalogHtml(course.description || 'Hands-on training course with live mentor guidance.');
            const dur = course.duration_weeks ? `${course.duration_weeks} Weeks` : 'Flexible';
            const fee = course.price_pkr ? `PKR ${Number(course.price_pkr).toLocaleString('en-US')}` : 'Online';
            return `
                <div class="career-card edev-card glass-card rounded-2xl shadow-xl overflow-hidden">
                    <div class="edev-card-head">
                        <span class="edev-card-logo-badge">
                            ${courseLogoMarkup(course.title, 'lazy', 'low')}
                        </span>
                        <span class="edev-card-cat">Training</span>
                    </div>
                    <div class="p-6">
                        <h3 class="text-xl font-bold text-white mb-2">${title}</h3>
                        <p class="text-gray-300 mb-4 text-sm">${desc}</p>
                        <div class="edev-card-meta">
                            <span>${escapeCatalogHtml(fee)}</span><span>${escapeCatalogHtml(dur)}</span><span>Mentor-Led</span>
                        </div>
                        <a href="apply.html?type=training&amp;title=${encodeURIComponent(course.title)}" data-title="${title}"
                           class="edev-card-btn mt-5 w-full font-semibold py-3 rounded-lg block text-center">
                            Enroll Now
                        </a>
                    </div>
                </div>
            `;
        }

        function renderEmptyCatalogCard(message) {
            return `
                <div class="col-span-full glass-card rounded-2xl p-8 text-center border border-slate-800/80">
                    <p class="text-slate-300 text-base font-medium">${escapeCatalogHtml(message)}</p>
                </div>
            `;
        }

        async function buildHomeCatalogSections() {
            if (homeCatalogBuilt) return;
            homeCatalogBuilt = true;

            const data = await getCatalog();
            const tracks = data.tracks || [];
            const courses = data.courses || [];

            const topTracks = tracks.filter((t) => t.is_top_pick === true);
            const featuredTracks = topTracks.length ? topTracks : tracks.slice(0, 3);
            const topProgramsEl = document.querySelector('#all-programs .home-programs-slider');
            if (topProgramsEl) {
                topProgramsEl.innerHTML = featuredTracks.length
                    ? featuredTracks.map(renderHomeInternshipCard).join('')
                    : renderEmptyCatalogCard('No internship programs published yet. Check back soon!');
            }

            const offerSliderEl = document.querySelector('.internships-offer-slider');
            if (offerSliderEl) {
                offerSliderEl.innerHTML = tracks.length
                    ? tracks.slice(0, 6).map(renderHomeInternshipCard).join('')
                    : renderEmptyCatalogCard('No internship programs published yet. Check back soon!');
            }

            const coursesSliderEl = document.querySelector('.career-options-slider');
            if (coursesSliderEl) {
                coursesSliderEl.innerHTML = courses.length
                    ? courses.slice(0, 3).map(renderHomeCourseCard).join('')
                    : renderEmptyCatalogCard('No training courses published yet. Check back soon!');
            }

            setupInternshipInfoButtons();
            setupCareerInfoButtons();
        }

        // --- Function to build the careers grid (DB-only) ---
        async function buildCareersGrid() {
            if (careersGridBuilt) return;
            careersGridBuilt = true;

            const data = await getCatalog();
            const careers = (data.courses || [])
                .filter((c) => c.is_active !== false)
                .map((c) => ({
                    title: c.title,
                    category: c.category || 'General',
                    originalPrice: c.original_price_pkr ? 'PKR ' + Number(c.original_price_pkr).toLocaleString('en-US') : '',
                    discountPrice: c.price_pkr ? 'PKR ' + Number(c.price_pkr).toLocaleString('en-US') : 'Free',
                    duration: c.duration_weeks ? c.duration_weeks + ' Weeks' : 'Flexible',
                    description: c.description || '',
                }));

            const grid = document.getElementById('careers-grid');
            if (!grid) return;

            if (!careers.length) {
                grid.innerHTML = renderEmptyCatalogCard('No training courses have been published yet. Please check back soon!');
                return;
            }

            const groupedCareers = careers.reduce((acc, career) => {
                if (!acc[career.category]) acc[career.category] = [];
                acc[career.category].push(career);
                return acc;
            }, {});

            const knownCategoryOrder = ['Data & AI Training', 'Engineering & Cloud Training', 'Design & Product Training', 'Emerging & Leadership Training'];
            const presentCategories = Object.keys(groupedCareers);
            const categoryOrder = knownCategoryOrder
                .filter((c) => presentCategories.indexOf(c) !== -1)
                .concat(presentCategories.filter((c) => knownCategoryOrder.indexOf(c) === -1));

            grid.innerHTML = ''; 

            const trackInsights = {
                'Data & AI Training': {
                    note: 'High-growth sector focused on extracting insights and building intelligent systems.',
                    pill: 'Most Popular',
                    ctaLabel: 'View AI Programs',
                    highlights: ['Industry-recognized Certificate', 'Live Projects', 'Placement Assistance'],
                    benefits: ['AI-driven future', 'High Salary Potential', 'Remote Opportunities'],
                    facts: [
                        { label: 'Avg Salary', value: '10LPA+' },
                        { label: 'Growth', value: '35% YoY' },
                        { label: 'Key Tool', value: 'Python' },
                        { label: 'Future', value: 'Very High' }
                    ]
                },
                'Engineering & Cloud Training': {
                    note: 'The backbone of modern tech, focusing on robust systems and cloud infrastructure.',
                    pill: 'Core Tech',
                    ctaLabel: 'View Eng Programs',
                    highlights: ['Hands-on Coding Labs', 'Cloud Deployments', 'Interview Prep'],
                    benefits: ['Global demand', 'Constant innovation', 'Strong job security'],
                    facts: [
                        { label: 'Avg Salary', value: '12LPA+' },
                        { label: 'Growth', value: '25% YoY' },
                        { label: 'Key Tool', value: 'AWS/React' },
                        { label: 'Future', value: 'Stable & High' }
                    ]
                },
                'Design & Product Training': {
                    note: 'Where creativity meets strategy. Focuses on user experience and business alignment.',
                    pill: 'Creative & Strategy',
                    ctaLabel: 'View Product Programs',
                    highlights: ['Portfolio Building', 'Client Scenarios', 'Tool Mastery'],
                    benefits: ['High creative freedom', 'Direct user impact', 'Strategic role'],
                    facts: [
                        { label: 'Avg Salary', value: '8LPA+' },
                        { label: 'Growth', value: '20% YoY' },
                        { label: 'Key Tool', value: 'Figma' },
                        { label: 'Future', value: 'High' }
                    ]
                },
                'Emerging & Leadership Training': {
                    note: 'Frontier technologies and roles shaping the next decade of digital evolution.',
                    pill: 'Innovation Focus',
                    ctaLabel: 'View Emerging Programs',
                    highlights: ['Cutting-edge curriculum', 'Advanced Architectures', 'Hackathon Prep'],
                    benefits: ['Pioneer new fields', 'High specialized value', 'Venture capital backing'],
                    facts: [
                        { label: 'Avg Salary', value: '15LPA+' },
                        { label: 'Growth', value: '45% YoY' },
                        { label: 'Key Tool', value: 'Web3/Unity' },
                        { label: 'Future', value: 'Exponential' }
                    ]
                }
            };

            categoryOrder.forEach((category) => {
                const categoryCareers = groupedCareers[category] || [];
                if (!categoryCareers.length) return;

                const cardsMarkup = categoryCareers.map((career, index) => {
                    const imageLoading = index < 2 ? 'eager' : 'lazy';
                    const imageFetchPriority = index < 2 ? 'high' : 'low';

                    return `
                    <article class="career-card internship-list-card glass-card rounded-2xl shadow-xl overflow-hidden flex flex-col" data-track-category="${category}">
                        <div class="edev-card-head">
                            <span class="edev-card-logo-badge">
                                ${courseLogoMarkup(career.title, imageLoading, imageFetchPriority)}
                            </span>
                            <span class="edev-card-head-tags">
                                <span class="edev-card-offer">Limited Offer</span>
                                <span class="edev-card-cat">Training</span>
                            </span>
                        </div>
                        <div class="p-6 flex-grow flex flex-col">
                            <h3 class="text-xl font-bold text-white my-3 md:my-2">${career.title}</h3>
                            
                            <!-- Desktop Pricing & Tags -->
                            <div class="hidden md:flex flex-col gap-4 mb-4">
                                <div class="flex items-center gap-3">
                                    <span class="text-2xl font-black text-cyan-400">${career.discountPrice}</span>
                                    <span class="text-sm text-slate-400 line-through">${career.originalPrice}</span>
                                </div>
                                <div class="flex flex-wrap gap-2">
                                    <span class="text-[10px] uppercase tracking-wider bg-slate-800 text-slate-300 px-2 py-1 rounded border border-slate-700">🕒 ${career.duration}</span>
                                    <span class="text-[10px] uppercase tracking-wider bg-slate-800 text-slate-300 px-2 py-1 rounded border border-slate-700">💻 Live Classes</span>
                                </div>
                            </div>

                            <!-- Mobile Compact Pricing -->
                            <div class="flex md:hidden items-center gap-2 mb-2">
                                <span class="text-lg font-bold text-cyan-400">${career.discountPrice}</span>
                                <span class="text-xs text-slate-400 line-through">${career.originalPrice}</span>
                                <span class="text-[10px] uppercase tracking-wider text-slate-400 ml-auto">🕒 ${career.duration}</span>
                            </div>

                            <p class="text-gray-300 mb-6 text-sm flex-grow">
                                ${career.description}
                            </p>

                            <!-- Desktop Button -->
                            <button class="training-enroll-btn hidden md:flex mt-auto w-full bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold py-3.5 rounded-xl shadow-[0_0_15px_rgba(6,182,212,0.3)]
                                            transform transition-all duration-300 border border-cyan-400/30
                                            hover:from-cyan-400 hover:to-blue-500 hover:-translate-y-1 hover:shadow-[0_0_25px_rgba(6,182,212,0.5)] items-center justify-center gap-2"
                                    data-career-title="${career.title}">
                                View Details & Enroll <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
                            </button>

                            <!-- Mobile Button -->
                            <button class="training-enroll-btn block md:hidden mt-auto w-full bg-slate-200 text-slate-800 font-semibold py-3 rounded-lg shadow-lg shadow-slate-300/25
                                            transform transition-all duration-300 hover:bg-slate-300 hover:-translate-y-1 hover:shadow-lg text-center"
                                    data-career-title="${career.title}">
                                View Details & Enroll
                            </button>
                        </div>
                    </article>
                    `;
                }).join('');

                const selectedInsight = trackInsights[category] || {
                    note: 'Explore the foundations and advanced techniques of this track.',
                    pill: 'In Demand',
                    ctaLabel: 'Learn More',
                    highlights: ['Industry aligned curriculum', 'Practical applications'],
                    benefits: ['High growth', 'Strong compensation'],
                    facts: [
                        { label: 'Demand', value: 'High' },
                        { label: 'Growth', value: 'Strong' }
                    ]
                };

                const factsMarkup = selectedInsight.facts.map((fact) => {
                    return `
                    <li>
                        <span class="fact-label">${fact.label}</span>
                        <span class="fact-value">${fact.value}</span>
                    </li>
                    `;
                }).join('');

                const highlightsMarkup = (selectedInsight.highlights || []).map((item) => {
                    return `<li>${item}</li>`;
                }).join('');

                const benefitsMarkup = (selectedInsight.benefits || []).map((item) => {
                    return `<li>${item}</li>`;
                }).join('');

                const trackMarkup = `
                <section class="internship-track-block" data-track-category="${category}">
                    <header class="internship-track-head">
                        <div class="internship-track-primary">
                            <div class="internship-track-meta">
                                <h2 class="internship-track-title">${category}</h2>
                                <span class="internship-track-count">${categoryCareers.length} Programs</span>
                            </div>
                            <p class="internship-track-note">${selectedInsight.note}</p>
                            <ul class="internship-track-facts">${factsMarkup}</ul>
                            <span class="internship-track-pill">${selectedInsight.pill}</span>
                            <ul class="internship-track-highlights">${highlightsMarkup}</ul>
                        </div>
                        <div class="internship-track-secondary">
                            <ul class="internship-track-benefits">${benefitsMarkup}</ul>
                            <a class="internship-track-cta" href="apply.html?type=training" target="_self" rel="noopener noreferrer">${selectedInsight.ctaLabel}</a>
                        </div>
                    </header>
                    <div class="internship-track-rail">${cardsMarkup}</div>
                </section>
                `;

                grid.insertAdjacentHTML('beforeend', trackMarkup);
            });

            setupCareerInfoButtons();
            careersGridBuilt = true;
        }

        // --- Function to build the internships grid (DB-only) ---
        async function buildInternshipsGrid() {
            if (internshipsGridBuilt) return;
            internshipsGridBuilt = true;

            const data = await getCatalog();
            const internships = (data.tracks || [])
                .filter((t) => t.is_active !== false)
                .map((t) => ({
                    title: t.title,
                    division: 'Internship',
                    category: t.category || 'General',
                    description: t.description || '',
                    image: t.image || '',
                }));

            const grid = document.getElementById('internships-grid');
            if (!grid) return; // Exit if grid isn't on the page

            if (!internships.length) {
                grid.innerHTML = renderEmptyCatalogCard('No internship programs have been published yet. Please check back soon!');
                return;
            }

            const groupedInternships = internships.reduce((acc, internship) => {
                if (!acc[internship.category]) acc[internship.category] = [];
                acc[internship.category].push(internship);
                return acc;
            }, {});

            const knownCategoryOrder = ['AI & Data', 'Software & Cloud', 'Design & Business', 'Emerging Tech'];
            const presentCategories = Object.keys(groupedInternships);
            const categoryOrder = knownCategoryOrder
                .filter((c) => presentCategories.indexOf(c) !== -1)
                .concat(presentCategories.filter((c) => knownCategoryOrder.indexOf(c) === -1));

            // Clear grid first
            grid.innerHTML = ''; 

            const trackInsights = {
                'AI & Data': {
                    note: 'Best for students aiming at AI engineer, data analyst, and ML-enabled software roles.',
                    pill: 'Hands-on Portfolio',
                    ctaLabel: 'Get AI Roadmap',
                    highlights: ['2 portfolio-ready projects', 'Model evaluation practice', 'Mentor review checkpoints'],
                    benefits: ['3+ Live Projects', 'Weekly mentor check-ins', 'Completion certificate'],
                    facts: [
                        { label: 'Duration', value: '4 Weeks' },
                        { label: 'Tools', value: 'Python + ML Stack' },
                        { label: 'Weekly Time', value: '8-10 Hours' },
                        { label: 'Live Projects', value: '3+' }
                    ]
                },
                'Software & Cloud': {
                    note: 'Ideal for building strong development fundamentals with deployment and cloud practices.',
                    pill: 'Placement Track',
                    ctaLabel: 'Get Dev Roadmap',
                    highlights: ['End-to-end mini deployment', 'Code quality feedback', 'Interview-aligned tasks'],
                    benefits: ['3+ Live Projects', 'Deployment walkthroughs', 'Peer + mentor review'],
                    facts: [
                        { label: 'Duration', value: '4 Weeks' },
                        { label: 'Focus', value: 'Build + Deploy' },
                        { label: 'Weekly Time', value: '9-11 Hours' },
                        { label: 'Live Projects', value: '3+' }
                    ]
                },
                'Design & Business': {
                    note: 'Suited for students interested in UI/UX, product thinking, and business-facing outcomes.',
                    pill: 'Creative + Product',
                    ctaLabel: 'Get Design Roadmap',
                    highlights: ['Case-study style workflow', 'Prototype + presentation output', 'Practical stakeholder framing'],
                    benefits: ['3+ Live Projects', 'Portfolio case-study support', 'Mentor design critique'],
                    facts: [
                        { label: 'Duration', value: '4 Weeks' },
                        { label: 'Deliverables', value: 'Case + Prototype' },
                        { label: 'Weekly Time', value: '7-9 Hours' },
                        { label: 'Live Projects', value: '3+' }
                    ]
                },
                'Emerging Tech': {
                    note: 'For learners exploring frontier domains and future-ready engineering skill sets.',
                    pill: 'Future Skills',
                    ctaLabel: 'Get Future Track Plan',
                    highlights: ['Trend-focused guided labs', 'Cross-domain project ideas', 'Future role readiness'],
                    benefits: ['3+ Live Projects', 'Innovation-first tasks', 'Mentored experimentation'],
                    facts: [
                        { label: 'Duration', value: '4 Weeks' },
                        { label: 'Mode', value: 'Mentor + Labs' },
                        { label: 'Weekly Time', value: '8-10 Hours' },
                        { label: 'Live Projects', value: '3+' }
                    ]
                }
            };

            categoryOrder.forEach((category) => {
                const categoryInternships = groupedInternships[category] || [];
                if (!categoryInternships.length) return;

                const cardsMarkup = categoryInternships.map((intern, index) => {
                    const imageLoading = index < 2 ? 'eager' : 'lazy';
                    const imageFetchPriority = index < 2 ? 'high' : 'low';

                    return `
                    <article class="career-card internship-list-card glass-card rounded-2xl shadow-xl overflow-hidden" data-internship-category="${category}">
                        <div class="edev-card-head">
                            <span class="edev-card-logo-badge">
                                ${courseLogoMarkup(intern.title, imageLoading, imageFetchPriority)}
                            </span>
                            <span class="edev-card-head-tags">
                                <span class="edev-card-cat">Internship</span>
                                <span class="edev-card-verified">✓ Verified</span>
                            </span>
                        </div>
                        <div class="p-6">
                            <h3 class="text-xl font-bold text-white my-3">${intern.title}</h3>
                            <p class="text-[11px] uppercase tracking-[0.14em] text-slate-400 mb-2">Remote · Mentor-led · Industry-aligned</p>
                            <p class="text-gray-300 mb-6 text-sm">
                                ${intern.description}
                            </p>
                            <a href="apply.html?type=internship&title=${encodeURIComponent(intern.title)}" target="_self" class="mt-4 w-full bg-slate-200 text-slate-800 font-semibold py-3 rounded-lg shadow-lg shadow-slate-300/25
                                            transform transition-all duration-300
                                            hover:bg-slate-300 hover:-translate-y-1 hover:shadow-lg block text-center">
                                Apply Now
                            </a>
                        </div>
                    </article>
                    `;
                }).join('');

                const selectedInsight = trackInsights[category] || {
                    note: 'Mentor-guided internship structure with practical tasks and career-oriented outcomes.',
                    pill: 'Student Friendly',
                    ctaLabel: 'Talk to Advisor',
                    highlights: ['Guided weekly milestones', 'Resume-friendly outcomes', 'Mentor-backed project feedback'],
                    benefits: ['3+ Live Projects', 'Weekly mentor check-ins', 'Completion certificate'],
                    facts: [
                        { label: 'Duration', value: '4 Weeks' },
                        { label: 'Mode', value: 'Remote + Mentor-Led' },
                        { label: 'Weekly Time', value: '8-10 Hours' },
                        { label: 'Live Projects', value: '3+' }
                    ]
                };

                const factsMarkup = selectedInsight.facts.map((fact) => {
                    return `
                    <li>
                        <span class="fact-label">${fact.label}</span>
                        <span class="fact-value">${fact.value}</span>
                    </li>
                    `;
                }).join('');

                const highlightsMarkup = (selectedInsight.highlights || []).map((item) => {
                    return `<li>${item}</li>`;
                }).join('');

                const benefitsMarkup = (selectedInsight.benefits || []).map((item) => {
                    return `<li>${item}</li>`;
                }).join('');

                const trackMarkup = `
                <section class="internship-track-block" data-track-category="${category}">
                    <header class="internship-track-head">
                        <div class="internship-track-primary">
                            <div class="internship-track-meta">
                                <h2 class="internship-track-title">${category}</h2>
                                <span class="internship-track-count">${categoryInternships.length} Programs</span>
                            </div>
                            <p class="internship-track-note">${selectedInsight.note}</p>
                            <ul class="internship-track-facts">${factsMarkup}</ul>
                            <span class="internship-track-pill">${selectedInsight.pill}</span>
                            <ul class="internship-track-highlights">${highlightsMarkup}</ul>
                        </div>
                        <div class="internship-track-secondary">
                            <ul class="internship-track-benefits">${benefitsMarkup}</ul>
                            <a class="internship-track-cta" href="apply.html?type=internship" target="_self" rel="noopener noreferrer">${selectedInsight.ctaLabel}</a>
                        </div>
                    </header>
                    <div class="internship-track-rail">${cardsMarkup}</div>
                </section>
                `;

                grid.insertAdjacentHTML('beforeend', trackMarkup);
            });

            setupInternshipInfoButtons();
            filterInternshipCards(internshipsSearchTerm);
            internshipsGridBuilt = true;
        }

        // --- NEW: Scroll To Top Logic ---
        function setupScrollToTop() {
            const scrollBtn = document.getElementById('scroll-to-top-btn');
            if (!scrollBtn) return;

            const baseBottomPx = 32;
            const footerClearancePx = 8;
            const maxLiftPx = 52;
            let inactivityTimeout;
            let lastScrollY = window.scrollY;
            let scrollTicking = false;
            let visibleFooters = [];

            const refreshVisibleFooters = () => {
                visibleFooters = Array.from(document.querySelectorAll('footer')).filter((footer) => {
                    return footer.offsetParent !== null && !footer.closest('.hidden');
                });
            };

            // Lift the button when a visible footer enters the viewport to avoid icon overlap.
            const updateButtonPosition = () => {
                let liftPx = 0;
                const viewportBottom = window.innerHeight;

                visibleFooters.forEach((footer) => {
                    const rect = footer.getBoundingClientRect();
                    const overlap = viewportBottom - rect.top;
                    if (overlap > 0) {
                        const subtleLift = Math.min(overlap + footerClearancePx, maxLiftPx);
                        liftPx = Math.max(liftPx, subtleLift);
                    }
                });

                scrollBtn.style.bottom = `${baseBottomPx + liftPx}px`;
            };

            const hideButton = () => {
                scrollBtn.classList.add('opacity-0', 'translate-y-10', 'pointer-events-none');
                scrollBtn.classList.remove('opacity-100', 'translate-y-0', 'pointer-events-auto');
            };

            const showButton = () => {
                scrollBtn.classList.remove('opacity-0', 'translate-y-10', 'pointer-events-none');
                scrollBtn.classList.add('opacity-100', 'translate-y-0', 'pointer-events-auto');
            };

            const resetTimer = () => {
                clearTimeout(inactivityTimeout);
                // UPDATED: Changed to 400ms
                inactivityTimeout = setTimeout(hideButton, 400);
            };

            const processScroll = () => {
                const currentScrollY = window.scrollY;
                updateButtonPosition();
                
                // 1. If at top (less than 300px), always hide
                if (currentScrollY <= 300) {
                    hideButton();
                    clearTimeout(inactivityTimeout);
                    lastScrollY = currentScrollY;
                    scrollTicking = false;
                    return;
                }

                // 2. Check scroll direction
                const isScrollingUp = currentScrollY < lastScrollY;
                const scrollDifference = Math.abs(currentScrollY - lastScrollY);

                // "Disappear when someone scroll up for a little" (threshold > 10px to avoid jitter)
                if (isScrollingUp && scrollDifference > 10) { 
                    hideButton();
                    clearTimeout(inactivityTimeout); // Clear timer as we forced hide
                } else if (!isScrollingUp) {
                    // Scrolling down: Show button
                    showButton();
                    resetTimer();
                }
                
                lastScrollY = currentScrollY;
                scrollTicking = false;
            };

            const handleScroll = () => {
                if (scrollTicking) return;
                scrollTicking = true;
                requestAnimationFrame(processScroll);
            };
            
            // Mouse move interaction should show button (unless at top)
            // No requestAnimationFrame throttle to avoid any lag
            let mouseMoveTicking = false;
            const handleMouseMove = () => {
                if (mouseMoveTicking) return;
                mouseMoveTicking = true;
                setTimeout(() => {
                    mouseMoveTicking = false;
                    if (window.scrollY > 300) {
                        showButton();
                        resetTimer();
                    }
                }, 50); // 50ms throttle
            };

            // Trigger on scroll
            window.addEventListener('scroll', handleScroll);
            
            // Trigger on mouse move
            if (!window.matchMedia('(hover: none)').matches) {
                window.addEventListener('mousemove', handleMouseMove);
            }
            window.addEventListener('resize', () => {
                refreshVisibleFooters();
                updateButtonPosition();
            });
            window.addEventListener('hashchange', () => {
                refreshVisibleFooters();
                updateButtonPosition();
            });

            // Set initial position immediately.
            refreshVisibleFooters();
            updateButtonPosition();

            // Smooth scroll to top on click
            scrollBtn.addEventListener('click', () => {
                window.scrollTo({
                    top: 0,
                    behavior: 'smooth'
                });
            });
        }

        // --- NEW: Inspirational Quote Rotation Logic ---
        function setupQuoteRotation() {
            const defaultQuotes = [
                {
                    text: "AI is like fire. It can cook your food, or it can burn down your house.",
                    author: "Sam Altman",
                    role: "CEO, OpenAI",
                    gradient: "linear-gradient(135deg, #1a1a1a 0%, #2d4a2b 100%)"
                },
                {
                    text: "I think it is possible for ordinary people to choose to be extraordinary.",
                    author: "Elon Musk",
                    role: "CEO, Tesla & SpaceX",
                    gradient: "linear-gradient(135deg, #1a1a1a 0%, #3a2d4a 100%)"
                },
                {
                    text: "Success is a lousy teacher. It seduces smart people into thinking they can't lose.",
                    author: "Bill Gates",
                    role: "Co-founder, Microsoft",
                    gradient: "linear-gradient(135deg, #1a1a1a 0%, #2d2a4a 100%)"
                }
            ];
            const gradients = [
                "linear-gradient(135deg, #1a1a1a 0%, #2d4a2b 100%)",
                "linear-gradient(135deg, #1a1a1a 0%, #3a2d4a 100%)",
                "linear-gradient(135deg, #1a1a1a 0%, #2d2a4a 100%)"
            ];
            const getActiveQuotes = () => {
                const dyn = window.__EDEV_DYNAMIC_QUOTES__;
                if (Array.isArray(dyn) && dyn.length) {
                    return dyn.map((q, idx) => ({
                        text: q.text || '',
                        author: q.author || '',
                        role: q.role || '',
                        gradient: gradients[idx % gradients.length]
                    }));
                }
                return defaultQuotes;
            };

            let currentIndex = 0;
            let isTransitioning = false;
            const quoteBox = document.getElementById('quote-box');
            const quoteText = document.getElementById('quote-text');
            const quoteAuthor = document.getElementById('quote-author');

            if (!quoteBox || !quoteText || !quoteAuthor) return;

            const applyQuoteVisuals = (quote) => {
                quoteBox.style.background = quote.gradient;
            };

            function updateQuote() {
                const quotes = getActiveQuotes();
                if (isTransitioning || !quotes.length) return;
                isTransitioning = true;

                // Move to next quote
                currentIndex = (currentIndex + 1) % quotes.length;
                const quote = quotes[currentIndex];

                // Quick fade out
                quoteText.style.opacity = '0';
                quoteAuthor.style.opacity = '0';

                setTimeout(() => {
                    // Update content
                    quoteText.textContent = quote.text;
                    quoteAuthor.innerHTML = `<p class="font-bold">${escapeCatalogHtml(quote.author)}</p><p class="text-sm">${escapeCatalogHtml(quote.role)}</p>`;
                    applyQuoteVisuals(quote);

                    // Quick fade in
                    setTimeout(() => {
                        quoteText.style.opacity = '1';
                        quoteAuthor.style.opacity = '1';
                        isTransitioning = false;
                    }, 50);
                }, 300);
            }

            // Set faster transitions
            quoteText.style.transition = 'opacity 0.3s ease-in-out';
            quoteAuthor.style.transition = 'opacity 0.3s ease-in-out';
            quoteBox.style.transition = 'background 0.5s ease-in-out';

            // Ensure initial state is visible
            quoteText.style.opacity = '1';
            quoteAuthor.style.opacity = '1';
            applyQuoteVisuals(getActiveQuotes()[0]);

            // Start rotation
            setInterval(updateQuote, 5000);
        }

        // --- Mobile Hero Carousel (auto + swipe) ---
        function setupMobileHeroCarousel() {
            if (!window.matchMedia('(max-width: 768px)').matches) return;

            const viewport = document.getElementById('hero-mobile-carousel-viewport');
            const track = document.getElementById('hero-mobile-carousel-track');
            if (!viewport || !track) return;

            const slides = Array.from(track.children);
            if (slides.length <= 1) return;

            let currentIndex = 0;
            let autoTimer = null;
            let touchStartX = 0;

            const updateCarousel = () => {
                track.style.transform = `translateX(-${currentIndex * 100}%)`;
            };

            const goToSlide = (index) => {
                currentIndex = (index + slides.length) % slides.length;
                updateCarousel();
            };

            const startAuto = () => {
                clearInterval(autoTimer);
                autoTimer = setInterval(() => {
                    goToSlide(currentIndex + 1);
                }, 2600);
            };

            const stopAuto = () => {
                clearInterval(autoTimer);
            };

            viewport.addEventListener('touchstart', (event) => {
                touchStartX = event.touches[0].clientX;
                stopAuto();
            }, { passive: true });

            viewport.addEventListener('touchend', (event) => {
                const touchEndX = event.changedTouches[0].clientX;
                const diff = touchStartX - touchEndX;

                if (Math.abs(diff) > 40) {
                    if (diff > 0) {
                        goToSlide(currentIndex + 1);
                    } else {
                        goToSlide(currentIndex - 1);
                    }
                }

                startAuto();
            }, { passive: true });

            updateCarousel();
            startAuto();
        }

        function printSiteMap() {
            const links = Array.from(document.querySelectorAll('a[href]'));
            const siteMap = links
                .map((link) => ({
                    text: (link.textContent || '').trim().replace(/\s+/g, ' '),
                    href: link.getAttribute('href') || ''
                }))
                .filter((item) => item.text && item.href)
                .filter((item, index, arr) => arr.findIndex((x) => x.text === item.text && x.href === item.href) === index);

            console.group('Site Map');
            console.table(siteMap);
            console.groupEnd();
            return siteMap;
        }

        window.printSiteMap = printSiteMap;

        

        async function applyDynamicPageContent() {
            let pages = null;
            try {
                const res = await fetch('/api/pages', { credentials: 'same-origin', cache: 'no-store' });
                if (!res.ok) return;
                const payload = await res.json();
                if (!payload || !payload.success || !payload.data) return;
                pages = payload.data;
            } catch {
                return;
            }

            // 0. Home Page (Outcomes, Perspective, Testimonials, FAQs)
            if (pages.home) {
                const h = pages.home;

                // Outcomes
                const outcomesSec = document.getElementById('program-outcomes');
                if (outcomesSec && h.outcomes) {
                    const o = h.outcomes;
                    const oh2 = outcomesSec.querySelector('.section-heading h2');
                    const osub = outcomesSec.querySelector('.section-heading .section-subtitle');
                    if (oh2 && o.heading) oh2.textContent = o.heading;
                    if (osub && o.subtitle) osub.textContent = o.subtitle;
                    const mGrid = outcomesSec.querySelector('.outcomes-metric-grid');
                    if (mGrid && Array.isArray(o.metrics) && o.metrics.length) {
                        mGrid.innerHTML = o.metrics.map((m) =>
                            `<article class="outcome-metric-card"><p class="outcome-metric-value">${escapeCatalogHtml(m.value)}</p><p class="outcome-metric-label">${escapeCatalogHtml(m.label)}</p></article>`
                        ).join('');
                    }
                    const pGrid = outcomesSec.querySelector('.outcomes-proof-grid');
                    if (pGrid && Array.isArray(o.proofs) && o.proofs.length) {
                        pGrid.innerHTML = o.proofs.map((p) =>
                            `<article class="outcomes-proof-card"><h3>${escapeCatalogHtml(p.title)}</h3><p>${escapeCatalogHtml(p.description)}</p></article>`
                        ).join('');
                    }
                }

                // Perspective
                const quoteSec = document.querySelector('.section-quote');
                if (quoteSec && h.perspective) {
                    const pr = h.perspective;
                    const qh2 = quoteSec.querySelector('.section-heading h2');
                    const qsub = quoteSec.querySelector('.section-heading .section-subtitle');
                    if (qh2 && pr.heading) qh2.textContent = pr.heading;
                    if (qsub && pr.subtitle) qsub.textContent = pr.subtitle;
                    if (Array.isArray(pr.quotes) && pr.quotes.length) {
                        window.__EDEV_DYNAMIC_QUOTES__ = pr.quotes;
                        const qt = document.getElementById('quote-text');
                        const qa = document.getElementById('quote-author');
                        if (qt) qt.textContent = pr.quotes[0].text || '';
                        if (qa) qa.innerHTML = `<p class="font-bold">${escapeCatalogHtml(pr.quotes[0].author || '')}</p><p class="text-sm">${escapeCatalogHtml(pr.quotes[0].role || '')}</p>`;
                    }
                }

                // Testimonials
                const testSec = document.querySelector('.section-testimonials');
                if (testSec && h.testimonials) {
                    const ts = h.testimonials;
                    const th2 = testSec.querySelector('.section-heading h2');
                    const tsub = testSec.querySelector('.section-heading .section-subtitle');
                    if (th2 && ts.heading) th2.textContent = ts.heading;
                    if (tsub && ts.subtitle) tsub.textContent = ts.subtitle;
                    const slider = testSec.querySelector('.testimonial-slider');
                    if (slider && Array.isArray(ts.items) && ts.items.length) {
                        slider.innerHTML = ts.items.map((item) => {
                            const initials = (item.name || 'ED').trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('') || 'ED';
                            const quoteText = String(item.quote || '').replace(/^"+|"+$/g, '');
                            return `
                                <div class="testimonial-card max-w-80 bg-slate-950 text-white rounded-2xl overflow-hidden shadow-lg shadow-cyan-500/10">
                                    <div class="testimonial-avatar">
                                        <span class="testimonial-initials">${escapeCatalogHtml(initials)}</span>
                                        <span class="testimonial-loc">${escapeCatalogHtml(item.location || '')}</span>
                                    </div>
                                    <div class="px-4 pb-4">
                                        <p class="font-medium border-b border-slate-700 pb-5 mt-4 min-h-28">"${escapeCatalogHtml(quoteText)}"</p>
                                        <p class="mt-4">- ${escapeCatalogHtml(item.name || '')}</p>
                                        <p class="text-sm font-medium bg-gradient-to-r from-[#8B5CF6] via-[#E0724A] to-[#9938CA] text-transparent bg-clip-text">${escapeCatalogHtml(item.role || '')}</p>
                                    </div>
                                </div>
                            `;
                        }).join('');
                    }
                }

                // FAQs
                const faqSec = document.getElementById('home-faq');
                if (faqSec && h.faqs) {
                    const fq = h.faqs;
                    const fh2 = faqSec.querySelector('.section-heading h2');
                    const fsub = faqSec.querySelector('.section-heading .section-subtitle');
                    if (fh2 && fq.heading) fh2.textContent = fq.heading;
                    if (fsub && fq.subtitle) fsub.textContent = fq.subtitle;
                    const list = faqSec.querySelector('.faq-list');
                    if (list && Array.isArray(fq.items) && fq.items.length) {
                        list.innerHTML = fq.items.map((item, idx) => `
                            <details class="faq-item"${idx === 0 ? ' open' : ''}>
                                <summary>${escapeCatalogHtml(item.question || '')}</summary>
                                <div class="faq-answer">${escapeCatalogHtml(item.answer || '')}</div>
                            </details>
                        `).join('');
                    }
                }
            }

            // 1. About Us
            const aboutRoot = document.getElementById('about-us-page');
            if (aboutRoot && pages.about) {
                const a = pages.about;
                const textCol = aboutRoot.querySelector('.about-content .max-w-lg');
                if (textCol) {
                    const h1 = textCol.querySelector('h1');
                    const h2 = textCol.querySelector('h2');
                    const paras = textCol.querySelectorAll('p');
                    const ctaLink = textCol.querySelector('a');
                    const ctaSpan = textCol.querySelector('a button span');
                    if (h1 && a.title) h1.textContent = a.title;
                    if (h2 && a.subtitle) h2.textContent = a.subtitle;
                    if (paras[0] && a.paragraph1) paras[0].textContent = a.paragraph1;
                    if (paras[1] && a.paragraph2) paras[1].textContent = a.paragraph2;
                    if (paras[2] && a.paragraph3) paras[2].textContent = a.paragraph3;
                    if (ctaLink && a.cta_url) ctaLink.setAttribute('href', a.cta_url);
                    if (ctaSpan && a.cta_label) ctaSpan.textContent = a.cta_label;
                }
                const mainImg = aboutRoot.querySelector('.about-content img.rounded-2xl');
                if (mainImg && a.image) mainImg.setAttribute('src', a.image);
                const badgeEl = aboutRoot.querySelector('.about-content .text-slate-800');
                if (badgeEl && a.community_badge) badgeEl.textContent = a.community_badge;
            }

            // 2. Our Team
            const teamRoot = document.getElementById('team-page');
            if (teamRoot && pages.team) {
                const t = pages.team;
                const heroArticle = teamRoot.querySelector('main article');
                if (heroArticle) {
                    const badge = heroArticle.querySelector('p.inline-flex');
                    const h1 = heroArticle.querySelector('h1');
                    const intro = heroArticle.querySelector('p.mt-6');
                    if (badge && t.badge) badge.textContent = t.badge;
                    if (h1 && (t.heading || t.heading_accent)) {
                        h1.innerHTML = `${escapeCatalogHtml(t.heading || '')} <span class="block text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-400">${escapeCatalogHtml(t.heading_accent || '')}</span>`;
                    }
                    if (intro && t.intro) intro.textContent = t.intro;
                    const statCards = heroArticle.querySelectorAll('.grid > div');
                    const stats = [
                        [t.stat1_value, t.stat1_label],
                        [t.stat2_value, t.stat2_label],
                        [t.stat3_value, t.stat3_label],
                        [t.stat4_value, t.stat4_label],
                    ];
                    statCards.forEach((card, idx) => {
                        const ps = card.querySelectorAll('p');
                        if (ps[0] && stats[idx]?.[0]) ps[0].textContent = stats[idx][0];
                        if (ps[1] && stats[idx]?.[1]) ps[1].textContent = stats[idx][1];
                    });
                }
                const ctaSections = teamRoot.querySelectorAll('main section.glass-card');
                const ctaSection = ctaSections[ctaSections.length - 1];
                if (ctaSection) {
                    const ctaH2 = ctaSection.querySelector('h2');
                    const ctaP = ctaSection.querySelector('p');
                    if (ctaH2 && t.cta_heading) ctaH2.textContent = t.cta_heading;
                    if (ctaP && t.cta_body) ctaP.textContent = t.cta_body;
                }
            }

            // 3. Contact Us
            const contactRoot = document.getElementById('contact-us-page');
            if (contactRoot && pages.contact) {
                const c = pages.contact;
                const heroH1 = contactRoot.querySelector('.contact-hero h1');
                const heroP = contactRoot.querySelector('.contact-hero p');
                const channelsH2 = contactRoot.querySelector('main > h2');
                if (heroH1 && c.heading) heroH1.textContent = c.heading;
                if (heroP && c.subtitle) heroP.textContent = c.subtitle;
                if (channelsH2 && c.channels_heading) channelsH2.textContent = c.channels_heading;
                if (c.instagram_url) {
                    contactRoot.querySelectorAll('.social-icon.instagram').forEach((el) => el.setAttribute('href', c.instagram_url));
                }
                if (c.telegram_url) {
                    contactRoot.querySelectorAll('.social-icon.telegram').forEach((el) => el.setAttribute('href', c.telegram_url));
                }
                if (c.youtube_url) {
                    contactRoot.querySelectorAll('.social-icon.youtube').forEach((el) => el.setAttribute('href', c.youtube_url));
                }
                if (c.linkedin_url) {
                    contactRoot.querySelectorAll('.social-icon.linkedin').forEach((el) => el.setAttribute('href', c.linkedin_url));
                }
                if (c.email) {
                    contactRoot.querySelectorAll('.social-icon.email').forEach((el) => el.setAttribute('href', 'mailto:' + c.email));
                }
                const waNum = (c.whatsapp || c.whatsapp_1 || '').trim();
                if (waNum) {
                    const digits = waNum.replace(/[^\d]/g, '');
                    document.querySelectorAll('a[href*="wa.me"]').forEach((a) => {
                        if (digits) a.setAttribute('href', 'https://wa.me/' + digits);
                        a.textContent = waNum;
                    });
                }
            }

            // 4. Privacy Policy
            const privacyRoot = document.getElementById('privacy-policy-page');
            if (privacyRoot && pages.privacy) {
                const p = pages.privacy;
                const content = privacyRoot.querySelector('.privacy-content');
                if (content) {
                    if (p.body && p.body.trim()) {
                        const blocks = p.body.trim().split(/\n\s*\n/);
                        const htmlBlocks = blocks.map((block) => {
                            const trimmed = block.trim();
                            if (trimmed.startsWith('## ')) {
                                return `<h2>${escapeCatalogHtml(trimmed.slice(3).trim())}</h2>`;
                            }
                            if (trimmed.startsWith('### ')) {
                                return `<h3>${escapeCatalogHtml(trimmed.slice(4).trim())}</h3>`;
                            }
                            return `<p>${escapeCatalogHtml(trimmed).replace(/\n/g, '<br>')}</p>`;
                        }).join('\n');
                        content.innerHTML =
                            `<h1>${escapeCatalogHtml(p.title || 'Privacy Policy')}</h1>` +
                            `<p>Last updated on ${escapeCatalogHtml(p.last_updated || '')}</p>` +
                            htmlBlocks +
                            (p.contact_email ? `<p>Questions? Contact us at <a href="mailto:${escapeCatalogHtml(p.contact_email)}">${escapeCatalogHtml(p.contact_email)}</a>.</p>` : '');
                    } else {
                        const h1 = content.querySelector('h1');
                        const firstP = content.querySelector('p');
                        if (h1 && p.title) h1.textContent = p.title;
                        if (firstP && p.last_updated) firstP.textContent = 'Last updated on ' + p.last_updated;
                    }
                }
            }
        }

        // Start everything on window load
        window.onload = () => {
            const safeRun = (fn, label) => {
                try { fn(); } catch (e) { console.warn(`[ElevateDev] ${label} init skipped:`, e.message); }
            };

            safeRun(setupNavigation, 'setupNavigation');
            safeRun(setupInternshipInfoButtons, 'setupInternshipInfoButtons');
            safeRun(setupCareerInfoButtons, 'setupCareerInfoButtons');
            safeRun(buildTeamSection, 'buildTeamSection');
            safeRun(setupScrollToTop, 'setupScrollToTop');
            safeRun(setupQuoteRotation, 'setupQuoteRotation');
            safeRun(setupMobileHeroCarousel, 'setupMobileHeroCarousel');

            // Warm the catalog cache and populate dynamic home sections + site pages from DB.
            safeRun(getCatalog, 'getCatalog');
            safeRun(buildHomeCatalogSections, 'buildHomeCatalogSections');
            safeRun(applyDynamicPageContent, 'applyDynamicPageContent');

            window.addEventListener('scroll', scheduleCurrentRouteScrollSave, { passive: true });
            window.addEventListener('beforeunload', saveCurrentRouteScrollPosition);

            // --- New Router Setup ---
            window.addEventListener('hashchange', handleHashChange); // Listen for hash changes
            handleHashChange(); // Run on initial load to check the URL

            // Ensure direct visits to verification.html always open the verification modal.
            const initialFileName = (window.location.pathname.split('/').pop() || '').toLowerCase();
            if (!window.location.hash && (initialFileName === 'verification' || initialFileName === 'verification.html')) {
                const overlay = document.getElementById('verification-modal-overlay');
                if (overlay) overlay.classList.remove('hidden');
            }

            console.info('Run printSiteMap() in the browser console to see all page links.');
        };


