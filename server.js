const express = require('express');
const path = require('path');
const hbs = require('hbs');
const session = require('express-session');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
dotenv.config();

const MONGO_URL = process.env.MONGO_URL;

const app = express();
const port = process.env.PORT || 2100;

// ==================== MONGODB MODEL ====================
const userSchema = new mongoose.Schema({
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    name: { type: String, default: 'Foydalanuvchi' },
    createdAt: { type: Date, default: Date.now }
});
const User = mongoose.model('User', userSchema);

// ==================== SESSIYA SOZLAMALARI ====================
app.use(session({
    secret: 'milana_premium_secret_key_2024',
    resave: false,
    saveUninitialized: true,
    cookie: { maxAge: 3600000 } // 1 soat
}));

// POST so'rovlar body'sini o'qish uchun
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// ==================== HANDLEBARS SOZLAMALARI ====================
const publicDirectoryPath = path.join(__dirname, 'public');
const viewsPath = path.join(__dirname, 'views');
const partialsPath = path.join(__dirname, 'views/partials');
// Handlebars yordamchilari
hbs.registerHelper('eq', function(a, b) {
    return a === b;
});

app.set('view engine', 'hbs');
app.set('views', viewsPath);
hbs.registerPartials(partialsPath);

app.use(express.static(publicDirectoryPath));
app.set('view options', { layout: 'layouts/main' });

// ==================== PRODUCTION MODELI (QOP) ====================
const productionSchema = new mongoose.Schema({
    workerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: Date, default: Date.now },
    size: { type: String, required: true }, // masalan: "50kg", "25kg", "40x60"
    quantity: { type: Number, required: true, min: 1 },
    weightPerUnit: { type: Number, required: true }, // kg
    pricePerUnit: { type: Number, required: true }, // so'm
    status: { type: String, enum: ['pending', 'in-progress', 'completed'], default: 'pending' },
    notes: { type: String }
});
const Production = mongoose.model('Production', productionSchema);

// ==================== MIDDLEWARE: LOGIN TEKSHIRISH ====================
const requireAuth = (req, res, next) => {
    if (!req.session.user) {
        return res.redirect('/login');
    }
    next();
};

// ==================== ROUTES ====================

// Bosh sahifa
app.get('/', (req, res) => {
    res.render('home', {
        title: 'Home',
        description: 'Welcome to our site',
        styles: ['/css/home.css'],
        scripts: ['/js/home.js']
    });
});

// Main sahifa (misol)
app.get('/main', (req, res) => {
    res.render('main', {
        layout: 'layouts/main',
        title: 'About Page',
        name: 'Your Name'
    });
});

// LOGIN (GET)
app.get('/login', (req, res) => {
    if (req.session.user) {
        return res.redirect('/dashboard');
    }
    res.render('login', {
        layout: 'layouts/main',
        hideHeaderFooter: true,
        title: 'Login',
        appName: 'Milana Premium',
        styles: ['/css/login.css'],
        scripts: ['/js/login.js'],
        error: null
    });
});

// LOGIN (POST) – AJAX va oddiy submit uchun mos
app.post('/login', async (req, res) => {
    const { email, password } = req.body;

    try {
        const user = await User.findOne({ email });

        if (!user) {
            if (req.xhr || (req.headers.accept && req.headers.accept.includes('json'))) {
                return res.status(401).json({ error: 'Email yoki parol noto‘g‘ri' });
            } else {
                return res.render('login', {
                    layout: 'layouts/main',
                    hideHeaderFooter: true,
                    title: 'Login',
                    styles: ['/css/login.css'],
                    scripts: ['/js/login.js'],
                    error: 'Email yoki parol noto‘g‘ri'
                });
            }
        }

        const isValidPassword = await bcrypt.compare(password, user.password);

        if (!isValidPassword) {
            if (req.xhr || (req.headers.accept && req.headers.accept.includes('json'))) {
                return res.status(401).json({ error: 'Email yoki parol noto‘g‘ri' });
            } else {
                return res.render('login', {
                    layout: 'layouts/main',
                    hideHeaderFooter: true,
                    title: 'Login',
                    styles: ['/css/login.css'],
                    scripts: ['/js/login.js'],
                    error: 'Email yoki parol noto‘g‘ri'
                });
            }
        }

        // Sessiyaga yozish
        req.session.user = {
            id: user._id,
            email: user.email,
            name: user.name
        };

        if (req.xhr || (req.headers.accept && req.headers.accept.includes('json'))) {
            return res.json({ redirect: '/dashboard' });
        } else {
            return res.redirect('/dashboard');
        }

    } catch (error) {
        console.error('Login xatosi:', error);
        if (req.xhr || (req.headers.accept && req.headers.accept.includes('json'))) {
            return res.status(500).json({ error: 'Tizim xatosi yuz berdi' });
        } else {
            return res.render('login', {
                layout: 'layouts/main',
                hideHeaderFooter: true,
                title: 'Login',
                styles: ['/css/login.css'],
                scripts: ['/js/login.js'],
                error: 'Tizim xatosi yuz berdi'
            });
        }
    }
});

// REGISTER (GET)
app.get('/register', (req, res) => {
    if (req.session.user) {
        return res.redirect('/dashboard');
    }
    res.render('register', {
        layout: 'layouts/main',
        hideHeaderFooter: true,
        title: 'Ro‘yxatdan o‘tish',
        styles: ['/css/login.css'],
        scripts: ['/js/register.js'],
        error: null
    });
});

// REGISTER (POST)
app.post('/register', async (req, res) => {
    const { email, password, name } = req.body;

    try {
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

        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = new User({
            email,
            password: hashedPassword,
            name: name || 'Foydalanuvchi'
        });
        await newUser.save();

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
        hideHeaderFooter: true,
        styles: ['/css/dashboard.css'],
        scripts: ['/js/dashboard.js']
    });
});


app.get('/qopDashboard', requireAuth, (req, res) => {
    res.render('admin/qopDashboard', {
        layout: 'layouts/main',
        title: 'QOP Dashboard',
        name: req.session.user.name,
        userEmail: req.session.user.email,
        hideHeaderFooter: true,
        styles: ['/css/qopDashboard.css'],
        scripts: ['/js/qopDashboard.js']
    });
});
app.get('/milanaQop', requireAuth, (req, res) => {
    res.render('admin/milanaQop', {
        layout: 'layouts/main',
        title: 'Milana QOP Dashboard',
        name: req.session.user.name,
        userEmail: req.session.user.email,
        hideHeaderFooter: true,
        styles: ['/css/milanaQop.css'],
        scripts: ['/js/milanaQop.js']
    });
});


// Logout
app.get('/logout', (req, res) => {
    req.session.destroy(() => {
        res.redirect('/login');
    });
});

// Product details (misol)
app.get('/details', (req, res) => {
    res.render('product/details', {
        layout: 'layouts/main',
        title: 'Product Details',
        name: 'Admin',
        hideHeaderFooter: false
    });
});

// ==================== QOP DASHBOARD ROUTES ====================
app.get('/qopDashboard', requireAuth, async (req, res) => {
    try {
        const workerId = req.session.user.id;
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        // Oxirgi 30 kunlik ishlab chiqarishlar
        const productions = await Production.find({ 
            workerId, 
            date: { $gte: thirtyDaysAgo } 
        }).sort({ date: -1 });

        // Umumiy statistika
        const totalQuantity = productions.reduce((acc, p) => acc + p.quantity, 0);
        const totalWeight = productions.reduce((acc, p) => acc + (p.quantity * p.weightPerUnit), 0);
        const totalValue = productions.reduce((acc, p) => acc + (p.quantity * p.pricePerUnit), 0);
        const inProgressCount = await Production.countDocuments({ 
            workerId, 
            status: 'in-progress' 
        });

        // O‘lchamlar bo‘yicha guruhlash (grafik uchun)
        const sizeStats = await Production.aggregate([
            { $match: { workerId, date: { $gte: thirtyDaysAgo } } },
            { $group: { _id: "$size", totalQuantity: { $sum: "$quantity" } } }
        ]);

        // Kunlik ishlab chiqarish (grafik uchun)
        const dailyStats = await Production.aggregate([
            { $match: { workerId, date: { $gte: thirtyDaysAgo } } },
            { $group: {
                _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" } },
                totalQuantity: { $sum: "$quantity" }
            }},
            { $sort: { _id: 1 } }
        ]);

        // Yordamchi formatlash
        const formatNumber = (num) => num.toLocaleString('uz-UZ');

        res.render('admin/qopDashboard', {
            layout: 'layouts/main',
            title: 'QOP Dashboard',
            name: req.session.user.name,
            userEmail: req.session.user.email,
            productions: productions.map(p => ({
                ...p.toObject(),
                formattedDate: p.date.toLocaleDateString('uz-UZ'),
                formattedPrice: p.pricePerUnit.toLocaleString()
            })),
            totalQuantity: formatNumber(totalQuantity),
            totalWeight: totalWeight.toFixed(1),
            totalValue: (totalValue / 1000000).toFixed(1), // million so‘m
            inProgressCount,
            sizeStatsJson: JSON.stringify(sizeStats),
            dailyStatsJson: JSON.stringify(dailyStats),
            styles: ['/css/qopDashboard.css'],
            scripts: ['/js/qopDashboard.js']
        });

    } catch (err) {
        console.error('Qop dashboard xatosi:', err);
        res.status(500).send('Server xatosi yuz berdi');
    }
});

// Yangi partiya qo‘shish
app.post('/api/production/add', requireAuth, async (req, res) => {
    try {
        const { size, quantity, weightPerUnit, pricePerUnit, status, notes } = req.body;
        const newProd = new Production({
            workerId: req.session.user.id,
            size,
            quantity: parseInt(quantity),
            weightPerUnit: parseFloat(weightPerUnit),
            pricePerUnit: parseFloat(pricePerUnit),
            status: status || 'pending',
            notes
        });
        await newProd.save();
        res.redirect('/qopDashboard');
    } catch (err) {
        console.error('Qo‘shish xatosi:', err);
        res.status(500).send('Xatolik yuz berdi');
    }
});


// Ombor sahifasi
app.get('/inventory', (req, res) => {
    res.render('inventory', {
        layout: 'layouts/main',
        title: 'Ombor',
        name: req.session.user?.name || 'Aziz',
        hideHeaderFooter: true,
        styles: ['/css/inventory.css'], // ixtiyoriy
        scripts: ['/js/inventory.js']
    });
});

// Hisobotlar sahifasi
app.get('/reports', (req, res) => {
    res.render('reports', {
        layout: 'layouts/main',
        title: 'Hisobotlar',
        name: req.session.user?.name || 'Aziz',
        hideHeaderFooter: true,
        styles: ['/css/reports.css'],
        scripts: ['/js/reports.js']
    });
});



// ==================== SERVERNI ISHGA TUSHIRISH ====================
const startServer = async () => {
    try {
        await mongoose.connect(MONGO_URL);
        console.log('MongoDB ga muvaffaqiyatli ulandi');

        // Default admin yaratish (agar mavjud bo‘lmasa)
        const adminEmail = 'admin';
        const adminPassword = '1';
        const existingAdmin = await User.findOne({ email: adminEmail });
        if (!existingAdmin) {
            const hashedPassword = await bcrypt.hash(adminPassword, 10);
            const adminUser = new User({
                email: adminEmail,
                password: hashedPassword,
                name: 'Administrator'
            });
            await adminUser.save();
            console.log('Default admin yaratildi: email=admin, parol=1');
        } else {
            console.log('Admin foydalanuvchi allaqachon mavjud');
        }

        app.listen(port, '0.0.0.0',() => {
            console.log(`Server is up on port ${port}`);
        });

    } catch (error) {
        console.error('MongoDB ulanish xatosi:', error);
        process.exit(1);
    }
};

startServer();