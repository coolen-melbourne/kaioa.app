// public/js/login.js
document.addEventListener('DOMContentLoaded', () => {
    // Parolni ko‘rsatish / yashirish
    const toggleButtons = document.querySelectorAll('.password-toggle');
    toggleButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            const input = this.closest('.input-group').querySelector('input');
            const type = input.getAttribute('type') === 'password' ? 'text' : 'password';
            input.setAttribute('type', type);
            
            // Ikonkani o‘zgartirish
            const icon = this.querySelector('ion-icon');
            icon.setAttribute('name', type === 'password' ? 'eye-outline' : 'eye-off-outline');
        });
    });

    // Forma submit qilinganda loading holati
    const form = document.getElementById('loginForm');
    const submitBtn = document.getElementById('submitBtn');
    const btnText = submitBtn.querySelector('.btn-text');
    const btnSpinner = submitBtn.querySelector('.btn-spinner');

    form.addEventListener('submit', async (e) => {
        e.preventDefault(); // Bu yergacha backend bo‘lmagani uchun to‘xtatamiz
        // Haqiqiy loyihada bu qatorni olib tashlang va form odatdagidek ishlasin
        
        // Loading holatini ko‘rsatish
        submitBtn.disabled = true;
        btnText.style.opacity = '0';
        btnSpinner.style.display = 'inline-flex';

        // Form ma'lumotlarini olish
        const formData = new FormData(form);
        const data = Object.fromEntries(formData);

        try {
            // Backendga so‘rov yuborish (o‘rniga fetch)
            const response = await fetch('/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });

            const result = await response.json();

            if (response.ok) {
                // Muvaffaqiyatli kirish
                window.location.href = '/dashboard'; // yoki kerakli sahifa
            } else {
                // Xatolikni ko‘rsatish
                showError(result.message || 'Login yoki parol noto‘g‘ri');
            }
        } catch (error) {
            showError('Server bilan bog‘lanishda xatolik yuz berdi');
        } finally {
            // Loadingni yashirish
            submitBtn.disabled = false;
            btnText.style.opacity = '1';
            btnSpinner.style.display = 'none';
        }
    });

    // Xatolik xabarini ko‘rsatish
    function showError(message) {
        const errorDiv = document.getElementById('errorMessage');
        const errorSpan = errorDiv.querySelector('span');
        errorSpan.textContent = message;
        errorDiv.style.display = 'flex';

        // 5 soniyadan so‘ng xatolikni yashirish
        setTimeout(() => {
            errorDiv.style.display = 'none';
        }, 5000);
    }

    // Xatolik xabarini yashirish (input fokuslanganda)
    const inputs = document.querySelectorAll('.input-group input');
    inputs.forEach(input => {
        input.addEventListener('focus', () => {
            document.getElementById('errorMessage').style.display = 'none';
        });
    });

    // Backend mavjud bo‘lmaganda test qilish uchun
    // Izoh: yuqoridagi fetch qismini o‘chirib, quyidagi simulyatsiyani ishlatishingiz mumkin
    /*
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        submitBtn.disabled = true;
        btnText.style.opacity = '0';
        btnSpinner.style.display = 'inline-flex';

        setTimeout(() => {
            // Muvaffaqiyatli simulyatsiya
            // window.location.href = '/dashboard';
            
            // Xatolik simulyatsiyasi
            showError('Email yoki parol noto‘g‘ri');
            
            submitBtn.disabled = false;
            btnText.style.opacity = '1';
            btnSpinner.style.display = 'none';
        }, 1500);
    });
    */
});