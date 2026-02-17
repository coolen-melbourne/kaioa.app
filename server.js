const express = require('express');
const path = require('path');
const hbs = require('hbs');
const session = require('express-session');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const app = express();
const port = process.env.PORT || 2100;

// MongoDB ulanish URL'i (siz bergan)
const mongoURI = 'mongodb+srv://husanchamakhmudov_db_user:qVlgbBrv9I8LDIdM@cluster0.dqo8vlm.mongodb.net/milana_db?retryWrites=true&w=majority';




// Foydalanuvchi modeli
const userSchema = new mongoose.Schema({
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    name: { type: String, default: 'Foydalanuvchi' },
    createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);

// Sessiya sozlamalari
app.use(session({
    secret: 'milana_premium_secret_key_2024',
    resave: false,
    saveUninitialized: true,
    cookie: { maxAge: 3600000 } // 1 soat
}));

// POST so'rovlar body'sini o'qish uchun
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Define paths for Express config
const publicDirectoryPath = path.join(__dirname, 'public');
const viewsPath = path.join(__dirname, 'views');
const partialsPath = path.join(__dirname, 'views/partials');

// Setup handlebars engine and views location
app.set('view engine', 'hbs');
app.set('views', viewsPath);
hbs.registerPartials(partialsPath);

// Setup static directory to serve
app.use(express.static(publicDirectoryPath));

// Layout default
app.set('view options', { layout: 'layouts/main' });

// Middleware: login tekshirish
const requireAuth = (req, res, next) => {
    if (!req.session.user) {
        return res.redirect('/login');
    }
    next();
};

// Routes
app.get('/', (req, res) => {
    res.render('home', {
        title: 'Home',
        description: 'Welcome to our site',
        styles: ['/css/home.css'],
        scripts: ['/js/home.js']
    });
});

app.get('/main', (req, res) => {
    res.render('main', {
        layout: 'layouts/main',
        title: 'About Page',
        name: 'Your Name'
    });
});

// LOGIN sahifasi (GET)
app.get('/login', (req, res) => {
    if (req.session.user) {
        return res.redirect('/dashboard');
    }
    res.render('login', {
        layout: 'layouts/main',
        hideHeaderFooter: true,
        title: 'Login',
        styles: ['/css/login.css'],
        scripts: ['/js/login.js'],
        error: null
    });
});

// LOGIN (POST)
app.post('/login', async (req, res) => {
    const { email, password } = req.body;

    try {
        // Foydalanuvchini email bo'yicha qidirish
        const user = await User.findOne({ email });

        if (!user) {
            return res.render('login', {
                layout: 'layouts/main',
                hideHeaderFooter: true,
                title: 'Login',
                styles: ['/css/login.css'],
                scripts: ['/js/login.js'],
                error: 'Email yoki parol noto‘g‘ri'
            });
        }

        // Parolni tekshirish (bcrypt)
        const isValidPassword = await bcrypt.compare(password, user.password);

        if (!isValidPassword) {
            return res.render('login', {
                layout: 'layouts/main',
                hideHeaderFooter: true,
                title: 'Login',
                styles: ['/css/login.css'],
                scripts: ['/js/login.js'],
                error: 'Email yoki parol noto‘g‘ri'
            });
        }

        // Sessiyaga foydalanuvchi ma'lumotini yozish
        req.session.user = {
            id: user._id,
            email: user.email,
            name: user.name
        };

        res.redirect('/dashboard');

    } catch (error) {
        console.error('Login xatosi:', error);
        res.render('login', {
            layout: 'layouts/main',
            hideHeaderFooter: true,
            title: 'Login',
            styles: ['/css/login.css'],
            scripts: ['/js/login.js'],
            error: 'Tizim xatosi yuz berdi'
        });
    }
});

// REGISTER sahifasi (GET)
app.get('/register', (req, res) => {
    if (req.session.user) {
        return res.redirect('/dashboard');
    }
    res.render('register', {
        layout: 'layouts/main',
        hideHeaderFooter: true,
        title: 'Ro‘yxatdan o‘tish',
        styles: ['/css/login.css'], // login.css ni qayta ishlatish mumkin
        scripts: ['/js/register.js'],
        error: null
    });
});

// REGISTER (POST)
app.post('/register', async (req, res) => {
    const { email, password, name } = req.body;

    try {
        // Email mavjudligini tekshirish
        const existingUser = await User.findOne({ email });

        if (existingUser) {
            return res.render('register', {
                layout: 'layouts/main',
                hideHeaderFooter: true,
                title: 'Ro‘yxatdan o‘tish',
                styles: ['/css/login.css'],
                scripts: ['/js/register.js'],
                error: 'Bu email allaqachon ro‘yxatdan o‘tgan'
            });
        }

        // Parolni hash qilish
        const hashedPassword = await bcrypt.hash(password, 10);

        // Yangi foydalanuvchi yaratish
        const newUser = new User({
            email,
            password: hashedPassword,
            name: name || 'Foydalanuvchi'
        });

        await newUser.save();

        // Avtomatik login
        req.session.user = {
            id: newUser._id,
            email: newUser.email,
            name: newUser.name
        };

        res.redirect('/dashboard');

    } catch (error) {
        console.error('Ro‘yxatdan o‘tish xatosi:', error);
        res.render('register', {
            layout: 'layouts/main',
            hideHeaderFooter: true,
            title: 'Ro‘yxatdan o‘tish',
            styles: ['/css/login.css'],
            scripts: ['/js/register.js'],
            error: 'Ro‘yxatdan o‘tishda xatolik yuz berdi'
        });
    }
});

// DASHBOARD (GET) – faqat login qilganlar uchun
app.get('/dashboard', requireAuth, (req, res) => {
    res.render('admin/dashboard', {
        layout: 'layouts/main',
        title: 'Dashboard',
        name: req.session.user.name,
        userEmail: req.session.user.email,
        hideHeaderFooter: true
    });
});


// Logout
app.get('/logout', (req, res) => {
    req.session.destroy(() => {
        res.redirect('/login');
    });
});

app.get('/details', (req, res) => {
    res.render('product/details', {
        layout: 'layouts/main',
        title: 'Product Details',
        name: 'Admin',
        hideHeaderFooter: true
    });
});

const startServer = async () => {
    try {
        await mongoose.connect(mongoURI);
        console.log('MongoDB ga muvaffaqiyatli ulandi');

        app.listen(port, () => {
            console.log(`Server is up on port ${port}`);
        });

    } catch (error) {
        console.error('MongoDB ulanish xatosi:', error);
        process.exit(1);
    }
};

startServer();
