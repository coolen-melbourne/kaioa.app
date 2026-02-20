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
    role: { type: String, default: 'user' },
    createdAt: { type: Date, default: Date.now }
});
const User = mongoose.model('User', userSchema);

const productionSchema = new mongoose.Schema({
    workerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    date: { type: Date, default: Date.now },
    size: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    weightPerUnit: { type: Number, required: true },
    pricePerUnit: { type: Number, required: true },
    status: { type: String, enum: ['pending', 'in-progress', 'completed'], default: 'pending' },
    notes: { type: String }
});
const Production = mongoose.model('Production', productionSchema);

// ==================== SESSIYA ====================
app.use(session({
    secret: 'milana_premium_secret_key_2024',
    resave: false,
    saveUninitialized: true,
    cookie: { maxAge: 3600000 }
}));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// ==================== HANDLEBARS ====================
const publicDirectoryPath = path.join(__dirname, 'public');
const viewsPath = path.join(__dirname, 'views');
const partialsPath = path.join(__dirname, 'views/partials');

hbs.registerHelper('eq', function(a, b) {
    return a === b;
});

app.set('view engine', 'hbs');
app.set('views', viewsPath);
hbs.registerPartials(partialsPath);
app.use(express.static(publicDirectoryPath));
app.set('view options', { layout: 'layouts/main' });

// ==================== MIDDLEWARE ====================
const requireAuth = (req, res, next) => {
    if (!req.session.user) return res.redirect('/login');
    next();
};

// ==================== ROUTES ====================
app.get('/', (req, res) => res.render('home', { title: 'Home' }));
app.get('/main', (req, res) => res.render('main', { layout: 'layouts/main', title: 'About' }));

// LOGIN (GET)
app.get('/login', (req, res) => {
    if (req.session.user) {
        switch (req.session.user.role) {
            case 'admin_dash': return res.redirect('/dashboard');
            case 'admin_milana': return res.redirect('/milanaQop');
            case 'admin_qop': return res.redirect('/qopDashboard');
            default: return res.redirect('/dashboard');
        }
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

// LOGIN (POST)
app.post('/login', async (req, res) => {
    const { email, password } = req.body;
    const isAjax = req.xhr || (req.headers.accept && req.headers.accept.includes('json'));

    try {
        const user = await User.findOne({ email });

        if (!user) {
            if (isAjax) return res.status(401).json({ error: 'Email yoki parol noto‘g‘ri' });
            return res.render('login', {
                layout: 'layouts/main',
                hideHeaderFooter: true,
                title: 'Login',
                styles: ['/css/login.css'],
                scripts: ['/js/login.js'],
                error: 'Email yoki parol noto‘g‘ri'
            });
        }

        const isValidPassword = await bcrypt.compare(password, user.password);

        if (!isValidPassword) {
            if (isAjax) return res.status(401).json({ error: 'Email yoki parol noto‘g‘ri' });
            return res.render('login', {
                layout: 'layouts/main',
                hideHeaderFooter: true,
                title: 'Login',
                styles: ['/css/login.css'],
                scripts: ['/js/login.js'],
                error: 'Email yoki parol noto‘g‘ri'
            });
        }

        req.session.user = {
            id: user._id,
            email: user.email,
            name: user.name,
            role: user.role
        };

        let redirectUrl = '/dashboard';
        switch (user.role) {
            case 'admin_dash': redirectUrl = '/dashboard'; break;
            case 'admin_milana': redirectUrl = '/milanaQop'; break;
            case 'admin_qop': redirectUrl = '/qopDashboard'; break;
            default: redirectUrl = '/dashboard';
        }

        if (isAjax) return res.json({ redirect: redirectUrl });
        res.redirect(redirectUrl);

    } catch (error) {
        console.error('Login xatosi:', error);
        if (isAjax) return res.status(500).json({ error: 'Tizim xatosi yuz berdi' });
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

// REGISTER (GET)
app.get('/register', (req, res) => {
    if (req.session.user) return res.redirect('/dashboard');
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
            name: name || 'Foydalanuvchi',
            role: 'user'
        });
        await newUser.save();

        req.session.user = {
            id: newUser._id,
            email: newUser.email,
            name: newUser.name,
            role: newUser.role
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

// DASHBOARD (asosiy)
app.get('/dashboard', requireAuth, (req, res) => {
    if (req.session.user.role !== 'admin_dash' && req.session.user.role !== 'admin') {
        return res.redirect('/login');
    }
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

// Milana uchun ombor
app.get('/inventoryMilana', requireAuth, (req, res) => {
    if (req.session.user.role !== 'admin_milana' && req.session.user.role !== 'admin') {
        return res.redirect('/login');
    }
    res.render('admin/inventoryMilana', {
        layout: 'layouts/main',
        title: 'Ombor (Milana)',
        name: req.session.user.name,
        userEmail: req.session.user.email,
        hideHeaderFooter: true,
        styles: ['/css/inventoryMilana.css'],
        scripts: ['/js/inventoryMilana.js']
    });
});

app.get('/cart', (req, res) => {
    res.render('cart'); // cart.hbs faylini ko'rsatadi
});

// Milana uchun hisobotlar
app.get('/reportsMilana', requireAuth, (req, res) => {
    if (req.session.user.role !== 'admin_milana' && req.session.user.role !== 'admin') {
        return res.redirect('/login');
    }
    res.render('admin/reportsMilana', {
        layout: 'layouts/main',
        title: 'Hisobotlar (Milana)',
        name: req.session.user.name,
        userEmail: req.session.user.email,
        hideHeaderFooter: true,
        styles: ['/css/reportsMilana.css'],
        scripts: ['/js/reportsMilana.js']
    });
});

// Qop umumiy ombor
app.get('/inventory', requireAuth, (req, res) => {
    if (req.session.user.role !== 'admin_qop' && req.session.user.role !== 'admin') {
        return res.redirect('/login');
    }
    res.render('inventory', {
        layout: 'layouts/main',
        title: 'Ombor',
        name: req.session.user.name,
        userEmail: req.session.user.email,
        hideHeaderFooter: true,
        styles: ['/css/inventory.css'],
        scripts: ['/js/inventory.js']
    });
});

// Qop umumiy hisobotlar
app.get('/reports', requireAuth, (req, res) => {
    if (req.session.user.role !== 'admin_qop' && req.session.user.role !== 'admin') {
        return res.redirect('/login');
    }
    res.render('reports', {
        layout: 'layouts/main',
        title: 'Hisobotlar',
        name: req.session.user.name,
        userEmail: req.session.user.email,
        hideHeaderFooter: true,
        styles: ['/css/reports.css'],
        scripts: ['/js/reports.js']
    });
});

// Milana Qop Dashboard
app.get('/milanaQop', requireAuth, (req, res) => {
    if (req.session.user.role !== 'admin_milana') {
        return res.redirect('/login');
    }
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

// Qop Dashboard (PaxtaObod)
app.get('/qopDashboard', requireAuth, async (req, res) => {
    if (req.session.user.role !== 'admin_qop') {
        return res.redirect('/login');
    }
    try {
        const workerId = req.session.user.id;
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const productions = await Production.find({ workerId, date: { $gte: thirtyDaysAgo } }).sort({ date: -1 });

        const totalQuantity = productions.reduce((acc, p) => acc + p.quantity, 0);
        const totalWeight = productions.reduce((acc, p) => acc + (p.quantity * p.weightPerUnit), 0);
        const totalValue = productions.reduce((acc, p) => acc + (p.quantity * p.pricePerUnit), 0);
        const inProgressCount = await Production.countDocuments({ workerId, status: 'in-progress' });

        const sizeStats = await Production.aggregate([
            { $match: { workerId, date: { $gte: thirtyDaysAgo } } },
            { $group: { _id: "$size", totalQuantity: { $sum: "$quantity" } } }
        ]);

        const dailyStats = await Production.aggregate([
            { $match: { workerId, date: { $gte: thirtyDaysAgo } } },
            { $group: {
                _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" } },
                totalQuantity: { $sum: "$quantity" }
            }},
            { $sort: { _id: 1 } }
        ]);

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
            totalValue: (totalValue / 1000000).toFixed(1),
            inProgressCount,
            hideHeaderFooter: true,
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

// Yangi partiya qo‘shish (qopDashboard uchun)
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

// Logout
app.get('/logout', (req, res) => {
    req.session.destroy(err => {
        if (err) console.log('Logout error:', err);
        res.clearCookie('connect.sid');
        res.redirect('/');
    });
});

// ==================== SERVERNI ISHGA TUSHIRISH ====================
const startServer = async () => {
    try {
        await mongoose.connect(MONGO_URL);
        console.log('MongoDB ga muvaffaqiyatli ulandi');

        // Uch xil admin foydalanuvchini yaratish
        const admins = [
            { email: 'admin1', password: '1', role: 'admin_dash', name: 'Full Admin' },
            { email: 'admin2', password: '2', role: 'admin_milana', name: 'Nozimjon Milana' },
            { email: 'admin3', password: '3', role: 'admin_qop', name: 'Shoxjaxon PaxtaObod' }
        ];

        for (let admin of admins) {
            const existing = await User.findOne({ email: admin.email });
            if (!existing) {
                const hashedPassword = await bcrypt.hash(admin.password, 10);
                const newAdmin = new User({
                    email: admin.email,
                    password: hashedPassword,
                    name: admin.name,
                    role: admin.role
                });
                await newAdmin.save();
                console.log(`✅ Admin yaratildi: ${admin.email} / ${admin.password} (${admin.role})`);
            } else {
                console.log(`ℹ️ Admin allaqachon mavjud: ${admin.email}`);
            }
        }

        app.listen(port, '0.0.0.0', () => {
            console.log(`🚀 Server is up on port ${port}`);
        });

    } catch (error) {
        console.error('❌ MongoDB ulanish xatosi:', error);
        process.exit(1);
    }
};

startServer();