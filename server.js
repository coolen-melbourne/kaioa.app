const express = require('express');
const path = require('path');
const hbs = require('hbs');

const app = express();
const port = process.env.PORT || 2100;

// Define paths for Express config
const publicDirectoryPath = path.join(__dirname, 'public');
const viewsPath = path.join(__dirname, 'views');
const partialsPath = path.join(__dirname, 'views/partials');

// Setup handlebars engine and views location
app.set('view engine', 'hbs');
app.set('views', viewsPath);
app.set('view options', { layout: 'layouts/main' });
hbs.registerPartials(partialsPath);

// Setup static directory to serve
app.use(express.static(publicDirectoryPath));
// 👇 Add this line to use the layout from views/layouts/main.hbs
app.set('view options', { layout: 'layouts/main' });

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

app.get('/login', (req, res) => {
    res.render('login', {
        layout: 'layouts/main',
        hideHeaderFooter: true,  // 👈 Bu qator header/footerni yashiradi
        title: 'Login',
        // styles va scripts kerak bo'lsa qo'shishingiz mumkin
        styles: ['/css/login.css'],
        scripts: ['/js/login.js']
    });
});


app.get('/dashboard', (req, res) => {
    res.render('admin/dashboard', {
        layout: 'layouts/main',
        title: 'Dashboard',
        name: 'Admin',
        hideHeaderFooter: true  // Bu header va footer ni yashiradi
    });
});

app.listen(port, () => {
    console.log(`Server is up on port ${port}`);
});