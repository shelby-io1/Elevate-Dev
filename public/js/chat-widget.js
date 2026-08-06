// ElevateDev Public Chat Widget
// Add this to the bottom of any public page: <script src="chat-widget.js"></script>

const PUBLIC_CHAT_API = "/api/chat";

(function() {
    // Inject the widget HTML
    const widgetHTML = `
    <!-- Floating Button -->
    <button id="chat-widget-btn" class="fixed bottom-6 right-6 w-14 h-14 bg-gradient-to-r from-emerald-600 to-cyan-500 hover:from-emerald-500 hover:to-cyan-400 rounded-full shadow-2xl flex items-center justify-center transition-transform hover:scale-110 z-[110] group">
        <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 text-white group-hover:rotate-12 transition" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
        </svg>
    </button>

    <!-- Chat Window Container -->
    <div id="chat-widget-container" class="fixed bottom-24 right-6 w-80 md:w-96 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl hidden flex-col z-[110] overflow-hidden transition-all duration-300" style="height: 500px; max-height: calc(100vh - 120px);">
        
        <!-- Header -->
        <div class="bg-slate-800 p-4 border-b border-slate-700 flex justify-between items-center">
            <div>
                <h3 class="font-bold text-white text-lg flex items-center gap-2">
                    <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                    Support Chat
                </h3>
                <p class="text-xs text-slate-400">Usually replies in a few minutes</p>
            </div>
            <div class="flex items-center gap-2">
                <button id="chat-widget-maximize" class="text-slate-400 hover:text-white transition" title="Maximize">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                    </svg>
                </button>
                <button id="chat-widget-close" class="text-slate-400 hover:text-white transition" title="Close">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                </button>
            </div>
        </div>

        <!-- 1. Onboarding Form -->
        <div id="chat-widget-onboarding" class="flex-1 p-6 overflow-y-auto hidden flex-col justify-center">
            <h4 class="text-white font-medium mb-4 text-center">Please enter your details to start chatting with our team.</h4>
            <form id="chat-onboarding-form" class="space-y-4">
                <div>
                    <label class="block text-xs font-medium text-slate-400 mb-1">Email Address</label>
                    <input type="email" id="chat-ob-email" required class="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500" placeholder="you@example.com">
                </div>
                <div>
                    <label class="block text-xs font-medium text-slate-400 mb-1">Domain / Track (Optional)</label>
                    <input type="text" id="chat-ob-domain" list="domain-list" class="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500" placeholder="Select or type domain">
                    <datalist id="domain-list">
                        <option value="Artificial Intelligence (AI)">
                        <option value="Python Programming">
                        <option value="Data Science">
                        <option value="Data Analytics">
                        <option value="Generative AI">
                        <option value="Full Stack development">
                        <option value="Frontend development">
                        <option value="Backend development">
                        <option value="Java programming">
                        <option value="Cloud Computing (AWS/Azure)">
                        <option value="DevOps">
                        <option value="Cyber Security">
                        <option value="UI/UX design">
                        <option value="Digital Marketing">
                        <option value="Stock Market Trading and Analysis">
                        <option value="AutoCAD">
                        <option value="Internet of things (IOT)">
                        <option value="Blockchain technology">
                        <option value="Prompt engineering">
                        <option value="Robotics and Automation">
                    </datalist>
                </div>
                <div>
                    <label class="block text-xs font-medium text-slate-400 mb-1">How can we help you?</label>
                    <textarea id="chat-ob-message" required rows="3" class="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500 resize-none" placeholder="Type your full query here..."></textarea>
                </div>
                <button type="submit" id="chat-ob-submit" class="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-medium py-2 rounded-lg transition mt-2 flex justify-center items-center gap-2">
                    Start Chat
                </button>
            </form>
        </div>

        <!-- 2. Active Chat View -->
        <div id="chat-widget-active" class="flex-1 hidden flex-col overflow-hidden relative">
            <div id="widget-chat-messages" class="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
                <!-- Messages go here -->
            </div>
            
            <!-- Image Preview Area -->
            <div id="image-preview-container" style="display: none; bottom: 80px;" class="absolute left-4 right-4 bg-slate-800 border border-slate-700 p-2 rounded-lg shadow-2xl z-[100]">
                <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2">
                        <img id="image-preview-img" class="h-10 w-10 object-cover rounded" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==" alt="Preview">
                        <span class="text-xs text-slate-300 truncate" id="image-preview-name">image.jpg</span>
                    </div>
                    <button type="button" id="remove-image-btn" class="text-slate-400 hover:text-white">
                        <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
                    </button>
                </div>
            </div>

            <div class="p-3 bg-slate-800 border-t border-slate-700">
                <form id="widget-reply-form" class="flex gap-2 relative items-center">
                    <label class="cursor-pointer text-slate-400 hover:text-emerald-400 transition p-1">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                        </svg>
                        <input type="file" id="chat-image-upload" accept="image/*" class="hidden">
                    </label>
                    
                    <input type="text" id="widget-reply-input" placeholder="Type a message..." required class="flex-1 bg-slate-900 border border-slate-700 rounded-full pl-4 pr-10 py-2 text-white text-sm focus:outline-none focus:border-emerald-500">
                    
                    <button type="submit" id="widget-send-btn" class="absolute right-2 top-1.5 text-emerald-500 hover:text-emerald-400 transition p-1 disabled:opacity-50">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                            <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
                        </svg>
                    </button>
                </form>
            </div>
        </div>
        
    </div>
    <style>
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background-color: #475569; border-radius: 10px; }
    </style>
    `;

    document.body.insertAdjacentHTML('beforeend', widgetHTML);

    // Elements
    const btnOpen = document.getElementById('chat-widget-btn');
    const btnClose = document.getElementById('chat-widget-close');
    const btnMaximize = document.getElementById('chat-widget-maximize');
    const container = document.getElementById('chat-widget-container');
    const viewOnboarding = document.getElementById('chat-widget-onboarding');
    const viewActive = document.getElementById('chat-widget-active');
    
    const obForm = document.getElementById('chat-onboarding-form');
    const replyForm = document.getElementById('widget-reply-form');
    const messagesContainer = document.getElementById('widget-chat-messages');

    // Image Upload Elements
    const imageUpload = document.getElementById('chat-image-upload');
    const previewContainer = document.getElementById('image-preview-container');
    const previewImg = document.getElementById('image-preview-img');
    const previewName = document.getElementById('image-preview-name');
    const removeImgBtn = document.getElementById('remove-image-btn');
    const chatInput = document.getElementById('widget-reply-input');
    let selectedImageBase64 = null;

    // State
    let sessionEmail = localStorage.getItem('public_chat_session_email');
    let chatHistory = [];
    let pollInterval = null;
    let heartbeatInterval = null;
    let isMaximized = false;
    let idleTime = 0; // Tracks user inactivity
    let lastMsgId = 0;

    // Reset idle timer when user interacts
    function resetIdle() { idleTime = 0; }
    document.addEventListener('mousemove', resetIdle);
    document.addEventListener('keydown', resetIdle);
    document.addEventListener('click', resetIdle);
    document.addEventListener('touchstart', resetIdle);

    // Toggle logic
    btnOpen.addEventListener('click', () => {
        container.classList.remove('hidden');
        container.classList.add('flex');
        btnOpen.classList.add('hidden');
        
        if (sessionEmail) {
            showActiveChat();
        } else {
            showOnboarding();
        }
    });

    btnClose.addEventListener('click', () => {
        container.classList.add('hidden');
        container.classList.remove('flex');
        btnOpen.classList.remove('hidden');
        if (pollInterval) clearInterval(pollInterval);
        if (heartbeatInterval) clearInterval(heartbeatInterval);
    });

    btnMaximize.addEventListener('click', () => {
        isMaximized = !isMaximized;
        if (isMaximized) {
            container.style.height = '85vh';
            container.style.maxHeight = '85vh';
            container.classList.remove('bottom-24', 'right-6', 'w-80', 'md:w-96');
            container.classList.add('top-1/2', 'left-1/2', '-translate-x-1/2', '-translate-y-1/2', 'w-[90vw]', 'max-w-[600px]');
            btnMaximize.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 14h6v6m10-10h-6V4m0 6l7-7M10 14l-7 7" /></svg>`;
            btnMaximize.title = "Minimize";
            btnClose.style.display = 'block';
        } else {
            container.style.height = '500px';
            container.style.maxHeight = 'calc(100vh - 120px)';
            container.classList.remove('top-1/2', 'left-1/2', '-translate-x-1/2', '-translate-y-1/2', 'w-[90vw]', 'max-w-[600px]');
            container.classList.add('bottom-24', 'right-6', 'w-80', 'md:w-96');
            btnMaximize.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" /></svg>`;
            btnMaximize.title = "Maximize";
            btnClose.style.display = 'block';
        }
    });

    // Image Upload Handlers
    imageUpload.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            if (!file.type.startsWith('image/')) {
                alert('Only image files are allowed.');
                imageUpload.value = '';
                return;
            }
            if (file.size > 5 * 1024 * 1024) {
                alert('Image size must be less than 5MB.');
                imageUpload.value = '';
                return;
            }

            const reader = new FileReader();
            reader.onload = (ev) => {
                selectedImageBase64 = ev.target.result;
                previewImg.src = selectedImageBase64;
                previewName.textContent = file.name;
                previewContainer.style.display = 'block';
                chatInput.required = false;
            };
            reader.readAsDataURL(file);
        }
    });

    window.removeImage = function() {
        selectedImageBase64 = null;
        imageUpload.value = '';
        previewContainer.style.display = 'none';
        chatInput.required = true;
    };

    function showOnboarding() {
        viewOnboarding.classList.remove('hidden');
        viewOnboarding.classList.add('flex');
        viewActive.classList.add('hidden');
        viewActive.classList.remove('flex');
    }

    function runSmartPoll() {
        if (!sessionEmail || !viewActive.classList.contains('flex')) return;
        
        idleTime += 5000;

        if (idleTime > 1200000) return;

        if (document.hidden && idleTime % 20000 !== 0) return;

        fetchMessages();
    }

    function showActiveChat() {
        viewOnboarding.classList.add('hidden');
        viewOnboarding.classList.remove('flex');
        viewActive.classList.remove('hidden');
        viewActive.classList.add('flex');
        
        resetIdle();
        fetchMessages();
        if (pollInterval) clearInterval(pollInterval);
        pollInterval = setInterval(runSmartPoll, 5000);

        if (heartbeatInterval) clearInterval(heartbeatInterval);
        heartbeatInterval = setInterval(sendHeartbeat, 15000);

        sendMarkRead();
    }

    // ===== HEARTBEAT PING (Online Status) =====
    async function sendHeartbeat() {
        if (!sessionEmail) return;
        try {
            await fetch(`${PUBLIC_CHAT_API}/ping`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: sessionEmail }) });
        } catch(e) { /* silent */ }
    }

    // ===== READ RECEIPTS =====
    async function sendMarkRead() {
        if (!sessionEmail) return;
        try {
            await fetch(`${PUBLIC_CHAT_API}/read`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: sessionEmail }) });
        } catch(e) { /* silent */ }
    }

    let originalTitle = document.title;
    let titleInterval = null;

    function renderMessages(messages) {
        if (chatHistory.length > 0 && messages.length > chatHistory.length) {
            const lastMsg = messages[messages.length - 1];
            if (lastMsg.sender === 'support') {
                try { new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3').play().catch(()=>{}); } catch(e) {}
                if (document.hidden) {
                    if (titleInterval) clearInterval(titleInterval);
                    titleInterval = setInterval(() => {
                        document.title = document.title === "(1) New Message!" ? originalTitle : "(1) New Message!";
                    }, 1000);
                }
                if (!document.hidden) {
                    sendMarkRead();
                }
            }
        }
        
        document.addEventListener("visibilitychange", () => {
            if (!document.hidden && titleInterval) {
                clearInterval(titleInterval);
                document.title = originalTitle;
            }
            if (!document.hidden && sessionEmail) {
                sendMarkRead();
            }
        });
        
        chatHistory = messages;
        messagesContainer.innerHTML = '';
        
        messages.forEach(msg => {
            const isUser = msg.sender === 'guest';
            const msgDiv = document.createElement('div');
            msgDiv.className = `flex flex-col ${isUser ? 'items-end' : 'items-start'} w-full`;
            
            const bubble = document.createElement('div');
            bubble.className = `max-w-[85%] p-2.5 rounded-2xl text-sm shadow-sm ${isUser ? 'bg-emerald-600 text-white rounded-tr-none' : 'bg-slate-800 border border-slate-700 text-slate-200 rounded-tl-none'}`;
            
            const imageUrl = msg.image_url || msg.imageUrl;
            if (imageUrl) {
                const img = document.createElement('img');
                img.src = imageUrl;
                img.className = 'w-full rounded-lg mb-2 cursor-pointer border border-slate-700/50 hover:opacity-90 transition';
                img.onclick = () => window.open(imageUrl, '_blank');
                bubble.appendChild(img);
            }
            
            const textSpan = document.createElement('span');
            textSpan.textContent = msg.body || msg.message || msg.text || '';
            bubble.appendChild(textSpan);
            
            const timeSpan = document.createElement('span');
            timeSpan.className = `text-[10px] text-slate-500 mt-1 ${isUser ? 'mr-1' : 'ml-1'}`;
            const ts = msg.created_at || msg.timestamp;
            timeSpan.textContent = ts ? new Date(ts).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : '';

            msgDiv.appendChild(bubble);
            msgDiv.appendChild(timeSpan);
            messagesContainer.appendChild(msgDiv);
        });

        setTimeout(() => { messagesContainer.scrollTop = messagesContainer.scrollHeight; }, 50);
    }

    // API Calls
    async function fetchMessages() {
        if (!sessionEmail) return;
        try {
            const response = await fetch(`${PUBLIC_CHAT_API}/messages?email=${encodeURIComponent(sessionEmail)}`);
            const result = await response.json();
            if (result.success && Array.isArray(result.data)) {
                if (result.data.length > chatHistory.length || chatHistory.length === 0) {
                    if (result.data.length > 0) lastMsgId = result.data[result.data.length - 1].id || lastMsgId;
                    renderMessages(result.data);
                }
            }
        } catch(err) { console.error("Chat sync error"); }
    }

    async function sendMessage(email, message, domain = '', base64Img = null) {
        const payloadObj = { email: email, message: message, domain: domain };
        if (base64Img) {
            payloadObj.image = base64Img.split(',')[1];
            payloadObj.imageMimeType = base64Img.split(';')[0].split(':')[1];
        }
        const response = await fetch(`${PUBLIC_CHAT_API}/send`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payloadObj)
        });
        return await response.json();
    }

    // Form Submissions
    obForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('chat-ob-email').value.trim();
        const domain = document.getElementById('chat-ob-domain').value.trim();
        const message = document.getElementById('chat-ob-message').value.trim();
        const btn = document.getElementById('chat-ob-submit');
        
        if (!email || !message) return;

        btn.disabled = true;
        btn.innerHTML = `<div class="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div> Starting...`;

        try {
            const res = await fetch(`${PUBLIC_CHAT_API}/onboard`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, domain, message })
            });
            const result = await res.json();
            
            if (result.success || result.status === 'already exists') {
                sessionEmail = email;
                localStorage.setItem('public_chat_session_email', email);
                showActiveChat();
            } else {
                alert("Error starting chat: " + (result.error || JSON.stringify(result)));
            }
        } catch(err) {
            alert("Network error: " + err.message);
        } finally {
            btn.disabled = false;
            btn.innerHTML = `Start Chat`;
        }
    });

    replyForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('widget-send-btn');
        const message = chatInput.value.trim();
        
        if (!message && !selectedImageBase64) return;

        // Optimistic UI
        const optimisticMsg = { 
            sender: 'guest', 
            body: message, 
            image_url: selectedImageBase64,
            created_at: new Date().toISOString() 
        };
        chatHistory.push(optimisticMsg);
        renderMessages(chatHistory);
        
        const tempBase64 = selectedImageBase64;
        
        chatInput.value = '';
        removeImage();
        btn.disabled = true;

        try {
            const res = await sendMessage(sessionEmail, message, '', tempBase64);
            if (!res.success && res.error) {
                alert(res.error);
                chatHistory.pop();
                renderMessages(chatHistory);
            }
        } catch(err) {
            alert("Failed to send message.");
            chatHistory.pop();
            renderMessages(chatHistory);
        } finally {
            btn.disabled = false;
            fetchMessages();
        }
    });

})();
