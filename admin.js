// Cấu hình Firebase
const firebaseConfig = {
  apiKey: "AIzaSyAOGjuS4sZRyJ8-91HnZW9EEcA7E-GCBF0",
  authDomain: "discoverbvrt.firebaseapp.com",
  projectId: "discoverbvrt",
  storageBucket: "discoverbvrt.firebasestorage.app",
  messagingSenderId: "726718452476",
  appId: "1:726718452476:web:68acf232f936f0110e3d79",
  measurementId: "G-5K7WDH158J"
};

// Khởi tạo Firebase SDK
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

// Các thành phần xử lý Popup Modal
let statusModal, modalTitle, modalMessage, modalSpinner, modalIcon, modalCloseBtn;

// Hàm hiển thị Popup/Modal thông báo tiến trình
function showPopup(title, message, type = "loading") {
    if (!statusModal) return;

    modalTitle.innerText = title;
    modalMessage.innerText = message;
    statusModal.classList.add("active");

    modalIcon.innerHTML = "";
    modalSpinner.style.display = "none";
    modalCloseBtn.style.display = "none";

    if (type === "loading") {
        modalSpinner.style.display = "block";
    } else if (type === "success") {
        modalIcon.innerHTML = '<i class="fa-solid fa-circle-check" style="color: #10b981; font-size: 3rem;"></i>';
        modalCloseBtn.style.display = "inline-block";
    } else if (type === "error") {
        modalIcon.innerHTML = '<i class="fa-solid fa-circle-xmark" style="color: #ef4444; font-size: 3rem;"></i>';
        modalCloseBtn.style.display = "inline-block";
    }
}

function hidePopup() {
    if (statusModal) {
        statusModal.classList.remove("active");
    }
}

// Hàm đổi Tab giao diện
function switchTab(tabId, clickedBtn) {
    document.querySelectorAll('.admin-tab').forEach(tab => {
        tab.classList.remove('active');
    });
    
    const targetTab = document.getElementById(tabId);
    if (targetTab) {
        targetTab.classList.add('active');
    }

    document.querySelectorAll('.menu-item').forEach(item => {
        item.classList.remove('active');
    });

    if (clickedBtn) {
        clickedBtn.classList.add('active');
    }
}

// Khởi tạo ứng dụng sau khi DOM sẵn sàng
window.addEventListener('DOMContentLoaded', () => {
    // Ánh xạ các phần tử modal
    statusModal = document.getElementById('status-modal');
    modalTitle = document.getElementById('modal-title');
    modalMessage = document.getElementById('modal-message');
    modalSpinner = document.getElementById('modal-spinner');
    modalIcon = document.getElementById('modal-icon-container');
    modalCloseBtn = document.getElementById('modal-close-btn');

    if (modalCloseBtn) {
        modalCloseBtn.addEventListener('click', hidePopup);
    }

    // Đổi nhãn text của tập tin Excel tải lên
    const fileInput = document.getElementById('excel-file');
    const fileLabelText = document.getElementById('file-label-text');
    if (fileInput && fileLabelText) {
        fileInput.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                fileLabelText.innerText = `Đã chọn: ${e.target.files[0].name}`;
            } else {
                fileLabelText.innerText = "Chọn file Excel (.xlsx)";
            }
        });
    }

    const btnThemes = document.getElementById('btn-tab-themes');
    const btnStudents = document.getElementById('btn-tab-students');
    const themeForm = document.getElementById('theme-form');
    const studentForm = document.getElementById('student-form');
    const btnImportExcel = document.getElementById('btn-import-excel');

    if (btnThemes) {
        btnThemes.addEventListener('click', (e) => {
            e.preventDefault();
            switchTab('tab-themes', btnThemes);
        });
    }

    if (btnStudents) {
        btnStudents.addEventListener('click', (e) => {
            e.preventDefault();
            switchTab('tab-students', btnStudents);
        });
    }

    if (themeForm) {
        themeForm.addEventListener('submit', createTheme);
    }
    if (studentForm) {
        studentForm.addEventListener('submit', createStudentAccount);
    }
    if (btnImportExcel) {
        btnImportExcel.addEventListener('click', importExcel);
    }

    // Tải dữ liệu ban đầu
    loadThemesToSelect();
    loadStudentList();
});

// 1. Tạo chủ đề mới
async function createTheme(e) {
    e.preventDefault();
    const nameField = document.getElementById('theme-name');
    const name = nameField ? nameField.value.trim() : "";
    if (!name) return;

    showPopup("Đang xử lý", "Đang ghi nhận chủ đề học tập mới vào hệ thống...", "loading");

    try {
        await db.collection("themes").add({
            name: name,
            createdAt: new Date().toISOString()
        });
        showPopup("Thành công", `Đã tạo chủ đề học tập: "${name}"`, "success");
        if (nameField) nameField.value = '';
        loadThemesToSelect();
    } catch (err) {
        console.error("Lỗi tạo chủ đề: ", err);
        showPopup("Lỗi kết nối", `Không thể tạo chủ đề mới. Chi tiết: ${err.message}`, "error");
    }
}

// Tải danh sách chủ đề đổ vào Select Option và List view
async function loadThemesToSelect() {
    const select = document.getElementById('select-theme-dest');
    const list = document.getElementById('active-themes-list');
    
    if (!select || !list) return;

    try {
        const querySnapshot = await db.collection("themes").get();
        select.innerHTML = '';
        list.innerHTML = '';

        if (querySnapshot.empty) {
            const option = document.createElement('option');
            option.value = "";
            option.innerText = "-- Chưa có chủ đề học --";
            select.appendChild(option);
            return;
        }

        querySnapshot.forEach((doc) => {
            const theme = doc.data();
            const option = document.createElement('option');
            option.value = doc.id;
            option.innerText = theme.name;
            select.appendChild(option);

            const li = document.createElement('li');
            li.innerHTML = `<i class="fa-solid fa-folder" style="color: #6366f1; margin-right: 8px;"></i> <strong>${theme.name}</strong>`;
            li.style.padding = "10px 0";
            list.appendChild(li);
        });
    } catch (err) {
        console.error("Lỗi tải danh sách chủ đề: ", err);
        select.innerHTML = '<option value="">Lỗi kết nối cơ sở dữ liệu</option>';
    }
}

// Hàm chuẩn hóa các key của row JSON (loại bỏ khoảng trắng, viết thường)
function normalizeRow(row) {
    const normalized = {};
    for (const key in row) {
        if (Object.prototype.hasOwnProperty.call(row, key)) {
            const cleanKey = key.trim().toLowerCase();
            let val = row[key];
            if (typeof val === 'string') {
                val = val.trim();
            }
            normalized[cleanKey] = val;
        }
    }
    return normalized;
}

// Hàm trích xuất và ánh xạ linh hoạt dữ liệu từ vựng từ các tên cột có thể xảy ra
function extractVocabData(normalizedRow) {
    // Tập hợp từ khóa tương đương cột 'word'
    const wordAliases = ['word', 'word ', 'tu', 'từ', 'từ vựng', 'english', 'tiếng anh', 'tieng anh'];
    let wordVal = "";
    for (const alias of wordAliases) {
        if (normalizedRow[alias] !== undefined && normalizedRow[alias] !== null) {
            wordVal = String(normalizedRow[alias]).trim();
            break;
        }
    }

    // Tập hợp từ khóa tương đương cột 'meaning'
    const meaningAliases = ['meaning', 'meaning ', 'nghia', 'nghĩa', 'tiếng việt', 'tieng viet', 'vietnamese', 'dịch'];
    let meaningVal = "";
    for (const alias of meaningAliases) {
        if (normalizedRow[alias] !== undefined && normalizedRow[alias] !== null) {
            meaningVal = String(normalizedRow[alias]).trim();
            break;
        }
    }

    // Tập hợp từ khóa tương đương cột 'ipa'
    const ipaAliases = ['ipa', 'ipa ', 'phienam', 'phiên âm'];
    let ipaVal = "";
    for (const alias of ipaAliases) {
        if (normalizedRow[alias] !== undefined && normalizedRow[alias] !== null) {
            ipaVal = String(normalizedRow[alias]).trim();
            break;
        }
    }

    return { word: wordVal, meaning: meaningVal, ipa: ipaVal };
}

// 2. Import Excel vào Chủ Đề
async function importExcel() {
    const themeId = document.getElementById('select-theme-dest').value;
    const fileInput = document.getElementById('excel-file');
    const fileLabelText = document.getElementById('file-label-text');
    
    if (!themeId) {
        showPopup("Thiếu thông tin", "Vui lòng chọn chủ đề đích trước khi thực hiện nạp tệp tin.", "error");
        return;
    }
    if (!fileInput || fileInput.files.length === 0) {
        showPopup("Thiếu thông tin", "Vui lòng chọn một file dữ liệu Excel (.xlsx hoặc .xls).", "error");
        return;
    }

    const file = fileInput.files[0];
    const reader = new FileReader();

    showPopup("Kiểm tra tệp tin", "Hệ thống đang kiểm tra cấu trúc dữ liệu tệp tin...", "loading");

    reader.onload = async function(e) {
        try {
            const data = new Uint8Array(e.target.result);
            const workbook = XLSX.read(data, { type: 'array' });
            const firstSheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[firstSheetName];
            
            const jsonData = XLSX.utils.sheet_to_json(worksheet);
            
            if (!jsonData || jsonData.length === 0) {
                showPopup("Tệp dữ liệu trống", "Tệp tin Excel tải lên không chứa dữ liệu.", "error");
                return;
            }

            const validRows = [];
            
            // Lọc và chuẩn hóa dữ liệu dòng
            jsonData.forEach(row => {
                const normRow = normalizeRow(row);
                const vocab = extractVocabData(normRow);
                // Chỉ nạp dòng có chứa cả từ vựng gốc và nghĩa
                if (vocab.word && vocab.meaning) {
                    validRows.push(vocab);
                }
            });

            if (validRows.length === 0) {
                showPopup(
                    "Lỗi cấu trúc", 
                    "Không tìm thấy cột thông tin phù hợp. Vui lòng đảm bảo tệp chứa các cột tiêu đề cơ bản như 'word' và 'meaning'.", 
                    "error"
                );
                return;
            }

            const vocabLimitPerDay = 20;
            const batchSize = 400; // Giới hạn an toàn của Firestore batch
            let processedCount = 0;

            showPopup("Đang tải lên", `Tìm thấy ${validRows.length} từ vựng hợp lệ. Bắt đầu lưu dữ liệu...`, "loading");

            for (let i = 0; i < validRows.length; i += batchSize) {
                const chunk = validRows.slice(i, i + batchSize);
                const batch = db.batch();

                chunk.forEach((vocab, index) => {
                    const globalIndex = i + index;
                    const dayNumber = Math.floor(globalIndex / vocabLimitPerDay) + 1;

                    // Tạo đối tượng Firestore có id ngẫu nhiên tự động sinh ra
                    const newDocRef = db.collection("vocabulary").doc();
                    batch.set(newDocRef, {
                        themeId: themeId,
                        word: vocab.word,
                        meaning: vocab.meaning,
                        ipa: vocab.ipa,
                        day: dayNumber
                    });
                });

                showPopup("Đang lưu trữ", `Tiến trình: Lô ${Math.floor(i / batchSize) + 1} (${processedCount + chunk.length}/${validRows.length} từ vựng)...`, "loading");
                await batch.commit();
                processedCount += chunk.length;
            }

            showPopup("Thành công", `Đã lưu trữ ${processedCount} từ vựng vào hệ thống và tự động phân chia chu kỳ 20 từ/Day hoàn thành!`, "success");
            fileInput.value = '';
            if (fileLabelText) fileLabelText.innerText = "Chọn file Excel (.xlsx)";

        } catch (error) {
            console.error("Lỗi khi ghi dữ liệu lên Firestore: ", error);
            showPopup("Thất bại", `Gặp lỗi trong quá trình tải tệp lên: ${error.message}`, "error");
        }
    };

    reader.onerror = function() {
        showPopup("Lỗi đọc tệp", "Hệ thống không thể mở và phân tích tệp tin này.", "error");
    };

    reader.readAsArrayBuffer(file);
}

// 3. Tạo tài khoản cho Học Sinh tự sinh mật khẩu
async function createStudentAccount(e) {
    e.preventDefault();
    const fullNameField = document.getElementById('student-fullname');
    const phoneField = document.getElementById('student-phone');

    const fullName = fullNameField ? fullNameField.value.trim() : "";
    const phone = phoneField ? phoneField.value.trim() : "";

    if (!fullName || !phone) {
        showPopup("Thông tin trống", "Họ tên và Số điện thoại không được để trống.", "error");
        return;
    }

    const autoPassword = Math.floor(100000 + Math.random() * 900000).toString();

    showPopup("Cấp tài khoản", `Đang khởi tạo tài khoản cho học sinh: ${fullName}...`, "loading");

    try {
        await db.collection("users").doc(phone).set({
            fullName: fullName,
            password: autoPassword,
            streak: 0,
            lastActiveDate: "",
            completedDays: {}
        });

        showPopup("Cấp tài khoản thành công!", `Học viên: ${fullName}\nTài khoản (SĐT): ${phone}\nMật khẩu: ${autoPassword}`, "success");
        
        if (fullNameField) fullNameField.value = '';
        if (phoneField) phoneField.value = '';
        loadStudentList();
    } catch (error) {
        console.error("Lỗi khi tạo tài khoản học sinh: ", error);
        showPopup("Thất bại", `Không thể tạo tài khoản: ${error.message}`, "error");
    }
}

// Hiển thị danh sách học sinh
async function loadStudentList() {
    const tbody = document.getElementById('student-list-body');
    if (!tbody) return;

    try {
        const querySnapshot = await db.collection("users").get();
        tbody.innerHTML = '';

        if (querySnapshot.empty) {
            tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; color: var(--text-gray);">Chưa có học sinh nào.</td></tr>';
            return;
        }

        querySnapshot.forEach((doc) => {
            const user = doc.data();
            const row = document.createElement('tr');
            row.innerHTML = `
                <td><strong>${user.fullName || "Không tên"}</strong></td>
                <td><span style="font-family: monospace;">${doc.id}</span></td>
                <td><code style="background: rgba(79, 70, 229, 0.08); padding: 4px 10px; border-radius:4px; font-weight: bold; color: var(--primary);">${user.password}</code></td>
                <td><span style="color: #f59e0b; font-weight: bold;"><i class="fa-solid fa-fire" style="color: #f59e0b; margin-right: 4px;"></i> ${user.streak || 0}</span></td>
            `;
            tbody.appendChild(row);
        });
    } catch (error) {
        console.error("Lỗi tải danh sách học sinh: ", error);
        tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; color: #ef4444;">Không thể kết nối đến cơ sở dữ liệu.</td></tr>';
    }
}