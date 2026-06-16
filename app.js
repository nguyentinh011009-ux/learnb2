// Sử dụng đúng cấu hình Firebase
const firebaseConfig = {
  apiKey: "AIzaSyAOGjuS4sZRyJ8-91HnZW9EEcA7E-GCBF0",
  authDomain: "discoverbvrt.firebaseapp.com",
  projectId: "discoverbvrt",
  storageBucket: "discoverbvrt.firebasestorage.app",
  messagingSenderId: "726718452476",
  appId: "1:726718452476:web:68acf232f936f0110e3d79",
  measurementId: "G-5K7WDH158J"
};

// Khởi tạo Firebase Compat
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

// Biến toàn cục quản lý trạng thái học sinh
let currentUser = null;
let currentThemeId = null;
let currentDay = null;
let currentVocabList = [];
let currentQuestionIndex = 0;
let learningMode = "EN"; // EN (Anh -> Việt) hoặc VI (Việt -> Anh)
let score = 0;

// Thành phần Modal thông báo
let appModal, modalTitle, modalMessage, modalSpinner, modalIcon, modalCloseBtn;

// Hàm hiển thị Popup Modal
function showPopup(title, message, type = "loading", closeCallback = null) {
    if (!appModal) return;

    modalTitle.innerText = title;
    modalMessage.innerText = message;
    appModal.classList.add("active");

    modalIcon.innerHTML = "";
    modalSpinner.style.display = "none";
    modalCloseBtn.style.display = "none";

    if (type === "loading") {
        modalSpinner.style.display = "block";
    } else if (type === "success") {
        modalIcon.innerHTML = '<i class="fa-solid fa-circle-check" style="color: #10b981; font-size: 3.5rem;"></i>';
        modalCloseBtn.style.display = "inline-block";
    } else if (type === "error") {
        modalIcon.innerHTML = '<i class="fa-solid fa-circle-xmark" style="color: #ef4444; font-size: 3.5rem;"></i>';
        modalCloseBtn.style.display = "inline-block";
    } else if (type === "warning") {
        modalIcon.innerHTML = '<i class="fa-solid fa-circle-exclamation" style="color: #f59e0b; font-size: 3.5rem;"></i>';
        modalCloseBtn.style.display = "inline-block";
    }

    // Thiết lập sự kiện đóng popup
    modalCloseBtn.onclick = () => {
        hidePopup();
        if (closeCallback) closeCallback();
    };
}

function hidePopup() {
    if (appModal) {
        appModal.classList.remove("active");
    }
}

// Kiểm tra phiên đăng nhập hiện tại khi tải trang
window.addEventListener('DOMContentLoaded', () => {
    appModal = document.getElementById('app-modal');
    modalTitle = document.getElementById('modal-title');
    modalMessage = document.getElementById('modal-message');
    modalSpinner = document.getElementById('modal-spinner');
    modalIcon = document.getElementById('modal-icon-container');
    modalCloseBtn = document.getElementById('modal-close-btn');

    const savedUser = localStorage.getItem('logged_user');
    if (savedUser) {
        loadUserData(savedUser);
    }

    // Gán nút đăng xuất và form đăng nhập
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }

    const btnLogout = document.getElementById('btn-logout');
    if (btnLogout) {
        btnLogout.addEventListener('click', logout);
    }

    // Cho phép ấn phím Enter để gửi kết quả kiểm tra
    const answerInput = document.getElementById('user-answer');
    if (answerInput) {
        answerInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                checkAnswer();
            }
        });
    }
});

async function handleLogin(e) {
    e.preventDefault();
    const phone = document.getElementById('username').value.trim();
    const pass = document.getElementById('password').value.trim();

    if (!phone || !pass) return;

    showPopup("Đang đăng nhập", "Hệ thống đang xác thực thông tin tài khoản...", "loading");

    try {
        const userDoc = await db.collection("users").doc(phone).get();
        if (userDoc.exists && userDoc.data().password === pass) {
            localStorage.setItem('logged_user', phone);
            await loadUserData(phone);
            hidePopup();
        } else {
            showPopup("Thất bại", "Số điện thoại hoặc mật khẩu không chính xác.", "error");
        }
    } catch (error) {
        console.error("Lỗi đăng nhập:", error);
        showPopup("Lỗi kết nối", `Không thể kết nối đến máy chủ. Lỗi: ${error.message}`, "error");
    }
}

async function loadUserData(userId) {
    try {
        const userDoc = await db.collection("users").doc(userId).get();
        if (userDoc.exists) {
            currentUser = { id: userId, ...userDoc.data() };
            
            // Cập nhật thông tin giao diện
            document.getElementById('student-name').innerText = currentUser.fullName;
            
            // Kiểm tra và cập nhật Lửa (Streak)
            await checkAndUpdateStreak();
            
            showScreen('main-screen');
            loadThemes();
        }
    } catch (error) {
        console.error("Lỗi nạp dữ liệu người dùng:", error);
        showPopup("Lỗi kết nối", "Có lỗi xảy ra khi tải thông tin cá nhân học sinh.", "error");
    }
}

// Logic duy trì và reset Lửa (Streak)
async function checkAndUpdateStreak() {
    const todayStr = getTodayString();
    let currentStreak = currentUser.streak || 0;
    let lastActive = currentUser.lastActiveDate || "";

    try {
        if (lastActive !== "") {
            const diffDays = getDaysDifference(lastActive, todayStr);
            if (diffDays > 1) {
                // Quên quá 1 ngày -> Mất toàn bộ lửa về 0
                currentStreak = 0;
                await db.collection("users").doc(currentUser.id).update({
                    streak: 0,
                    lastActiveDate: todayStr
                });
            }
        } else {
            await db.collection("users").doc(currentUser.id).update({
                lastActiveDate: todayStr
            });
        }
        
        document.getElementById('streak-count').innerText = currentStreak;
        currentUser.streak = currentStreak;
    } catch (error) {
        console.error("Lỗi cập nhật Streak:", error);
    }
}

// Lấy danh sách chủ đề
async function loadThemes() {
    const themesGrid = document.getElementById('themes-grid');
    themesGrid.innerHTML = '<p class="text-muted">Đang tải các chủ đề học tập...</p>';
    
    try {
        const querySnapshot = await db.collection("themes").get();
        themesGrid.innerHTML = '';
        querySnapshot.forEach((docSnap) => {
            const theme = docSnap.data();
            const themeId = docSnap.id;
            
            const card = document.createElement('div');
            card.className = 'item-card';
            card.innerHTML = `
                <h3><i class="fa-solid fa-folder-open" style="color: var(--secondary)"></i> ${theme.name}</h3>
                <p style="margin-top: 10px; color: var(--text-muted); font-size: 0.9rem;">Danh sách từ vựng đã được hệ thống phân bổ theo ngày.</p>
            `;
            card.onclick = () => selectTheme(themeId, theme.name);
            themesGrid.appendChild(card);
        });
    } catch (error) {
        console.error("Lỗi tải chủ đề:", error);
        themesGrid.innerHTML = '<p class="text-danger">Không thể tải danh sách chủ đề học tập.</p>';
    }
}

// Lấy danh sách Day của chủ đề đã chọn
async function selectTheme(themeId, themeName) {
    currentThemeId = themeId;
    document.getElementById('selected-theme-title').innerText = themeName;
    showSection('day-selection');
    
    // Đếm số Day đã hoàn thành trong ngày hôm nay của User
    const todayStr = getTodayString();
    let todayLearnedCount = 0;
    
    if (currentUser.completedDays) {
        todayLearnedCount = Object.values(currentUser.completedDays).filter(date => date === todayStr).length;
    }
    document.getElementById('today-learned-count').innerText = todayLearnedCount;

    try {
        // Truy vấn tất cả từ vựng của chủ đề này
        const vocabSnapshot = await db.collection("vocabulary").where("themeId", "==", themeId).get();
        
        // Tìm max Day hiện tại
        let maxDay = 0;
        vocabSnapshot.forEach(doc => {
            const v = doc.data();
            if (v.day > maxDay) maxDay = v.day;
        });

        const daysGrid = document.getElementById('days-grid');
        daysGrid.innerHTML = '';

        if (maxDay === 0) {
            daysGrid.innerHTML = '<p class="text-muted" style="grid-column: 1/-1; text-align: center;">Chủ đề này chưa có nội dung bài học.</p>';
            return;
        }

        for (let d = 1; d <= maxDay; d++) {
            const dayCard = document.createElement('div');
            const dayKey = `${themeId}_Day${d}`;
            const isCompleted = currentUser.completedDays && currentUser.completedDays[dayKey];
            
            dayCard.className = `item-card ${isCompleted ? 'completed' : ''}`;
            dayCard.innerHTML = `
                <h3>Day ${d}</h3>
                <p style="font-size: 0.85rem; color: var(--text-muted); margin-top:5px;">5 từ vựng B2 mục tiêu</p>
            `;
            
            dayCard.onclick = () => {
                if (!isCompleted && todayLearnedCount >= 2) {
                    showPopup("Giới hạn học tập", "Bạn đã học đủ giới hạn tối đa 2 bài mới hôm nay. Hãy ôn lại những bài cũ hoặc quay lại vào ngày mai để tăng tiếp Streak Lửa nhé!", "warning");
                    return;
                }
                previewDay(d);
            };
            daysGrid.appendChild(dayCard);
        }
    } catch (error) {
        console.error("Lỗi phân tích chủ đề: ", error);
        showPopup("Lỗi nạp bài học", "Có sự cố xảy ra khi phân tích bài học chủ đề.", "error");
    }
}

// Xem trước từ vựng trước khi kiểm tra
async function previewDay(dayNum) {
    currentDay = dayNum;
    document.getElementById('preview-title').innerText = `Học tập & Ôn tập - Day ${dayNum}`;
    showSection('preview-section');

    try {
        const vocabSnapshot = await db.collection("vocabulary")
            .where("themeId", "==", currentThemeId)
            .where("day", "==", dayNum)
            .get();

        currentVocabList = [];
        vocabSnapshot.forEach(doc => {
            currentVocabList.push(doc.data());
        });

        const tbody = document.getElementById('vocab-preview-list');
        tbody.innerHTML = '';
        
        if (currentVocabList.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" style="text-align: center;">Chưa có từ vựng nào trong Day này.</td></tr>';
            return;
        }

        currentVocabList.forEach((v) => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td><strong>${v.word}</strong></td>
                <td><span style="color: var(--secondary)">[${v.ipa || ''}]</span></td>
                <td>${v.meaning}</td>
                <td>
                    <button class="btn-audio-table" onclick="speakWord('${v.word}')">
                        <i class="fa-solid fa-volume-high"></i>
                    </button>
                </td>
            `;
            tbody.appendChild(row);
        });
    } catch (error) {
        console.error("Lỗi nạp từ vựng preview:", error);
    }
}

window.startLearning = function(mode) {
    if (currentVocabList.length === 0) return;
    learningMode = mode;
    currentQuestionIndex = 0;
    score = 0;
    document.getElementById('practice-mode-indicator').innerText = mode === "EN" ? "Nhập tiếng Việt tương ứng" : "Nhập tiếng Anh tương ứng";
    showSection('learning-section');
    nextQuestion();
};

function nextQuestion() {
    if (currentQuestionIndex >= currentVocabList.length) {
        completeDay();
        return;
    }

    const currentWord = currentVocabList[currentQuestionIndex];
    const progressPercent = (currentQuestionIndex / currentVocabList.length) * 100;
    document.getElementById('learning-progress').style.width = `${progressPercent}%`;
    document.getElementById('question-index').innerText = `${currentQuestionIndex + 1}/${currentVocabList.length}`;
    
    const prompt = document.getElementById('prompt-word');
    const input = document.getElementById('user-answer');
    const audioBtn = document.getElementById('btn-audio-prompt');
    const feedback = document.getElementById('feedback-message');
    
    input.value = '';
    feedback.innerText = '';
    feedback.className = 'feedback';
    
    if (learningMode === "EN") {
        prompt.innerText = currentWord.word; // Từ tiếng Anh
        audioBtn.style.display = 'inline-flex';
        speakWord(currentWord.word);
    } else {
        prompt.innerText = currentWord.meaning; // Từ tiếng Việt
        audioBtn.style.display = 'none';
    }

    // Khôi phục nút và cho phép chỉnh sửa
    input.disabled = false;
    const submitBtn = document.getElementById('btn-submit-answer');
    submitBtn.disabled = false;
    submitBtn.onclick = checkAnswer;
    
    // Tự động focus vào ô nhập liệu
    input.focus();
}

function checkAnswer() {
    const input = document.getElementById('user-answer');
    const userAns = input.value.trim().toLowerCase();
    const currentWord = currentVocabList[currentQuestionIndex];
    const feedback = document.getElementById('feedback-message');
    const submitBtn = document.getElementById('btn-submit-answer');

    if (!userAns) return; // Không phản hồi khi ô trống

    // Khóa tạm thời nút bấm để chống bấm lặp
    input.disabled = true;
    submitBtn.disabled = true;
    
    let isCorrect = false;
    let correctAnswer = "";

    if (learningMode === "EN") {
        correctAnswer = currentWord.meaning.trim().toLowerCase();
        // Hỗ trợ so khớp tương đối gần đúng cho tiếng Việt
        isCorrect = userAns === correctAnswer || correctAnswer.includes(userAns) && userAns.length > 1;
    } else {
        correctAnswer = currentWord.word.trim().toLowerCase();
        isCorrect = userAns === correctAnswer;
    }

    if (isCorrect) {
        feedback.innerText = "Chính xác!";
        feedback.className = "feedback correct";
        speakWord(currentWord.word);
        score++;
    } else {
        feedback.innerText = `Chưa đúng! Đáp án đúng: ${learningMode === 'EN' ? currentWord.meaning : currentWord.word}`;
        feedback.className = "feedback incorrect";
    }

    setTimeout(() => {
        currentQuestionIndex++;
        nextQuestion();
    }, 2200);
}

// Xử lý khi hoàn thành tất cả các câu hỏi
async function completeDay() {
    const todayStr = getTodayString();
    const dayKey = `${currentThemeId}_Day${currentDay}`;
    const userRef = db.collection("users").doc(currentUser.id);
    
    let updatedCompletedDays = { ...currentUser.completedDays } || {};
    const wasAlreadyCompleted = !!updatedCompletedDays[dayKey];

    // Chỉ cập nhật trạng thái nếu học viên chưa từng hoàn thành Day này
    if (!wasAlreadyCompleted) {
        updatedCompletedDays[dayKey] = todayStr;
        let newStreak = (currentUser.streak || 0) + 1;
        
        try {
            await userRef.update({
                completedDays: updatedCompletedDays,
                streak: newStreak,
                lastActiveDate: todayStr
            });
            
            currentUser.streak = newStreak;
            document.getElementById('streak-count').innerText = newStreak;
        } catch (error) {
            console.error("Lỗi đồng bộ thành tích học tập: ", error);
        }
    }

    // Hiển thị Popup Modal thông báo thành tích thay cho alert mặc định
    showPopup(
        "Hoàn thành bài học!", 
        `Chúc mừng bạn đã hoàn thành Day ${currentDay} với kết quả đạt được: ${score}/${currentVocabList.length} câu chính xác. Hãy tiếp tục duy trì ngọn lửa hàng ngày nhé!`, 
        "success",
        () => {
            // Quay về màn hình chọn Day
            loadUserData(currentUser.id);
            selectTheme(currentThemeId, document.getElementById('selected-theme-title').innerText);
        }
    );
}

// Web Speech API phát âm tiếng Anh chuẩn Mỹ
window.speakWord = function(text) {
    if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'en-US';
        utterance.rate = 0.85;
        window.speechSynthesis.speak(utterance);
    }
};

window.speakCurrentWord = function() {
    const currentWord = currentVocabList[currentQuestionIndex];
    if (currentWord) speakWord(currentWord.word);
};

// Quản lý chuyển cảnh
window.showSection = function(sectionId) {
    document.querySelectorAll('.dashboard-section').forEach(sec => {
        sec.classList.remove('active');
    });
    document.getElementById(sectionId).classList.add('active');
};

window.goBackToDays = function() {
    selectTheme(currentThemeId, document.getElementById('selected-theme-title').innerText);
};

function showScreen(screenId) {
    document.querySelectorAll('.screen').forEach(scr => {
        scr.classList.remove('active');
    });
    document.getElementById(screenId).classList.add('active');
}

function logout() {
    localStorage.removeItem('logged_user');
    currentUser = null;
    showScreen('login-screen');
}

// Hàm hỗ trợ ngày tháng
function getTodayString() {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function getDaysDifference(date1, date2) {
    const d1 = new Date(date1);
    const d2 = new Date(date2);
    const timeDiff = Math.abs(d2.getTime() - d1.getTime());
    return Math.floor(timeDiff / (1000 * 60 * 60 * 24));
}
// Quay lại bảng xem trước từ vựng của Day hiện tại khi học sinh dừng ôn tập
window.goBackToPreview = function() {
    showSection('preview-section');
};