const express = require('express'); 
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const studentInfo = require('../week3/StudentInfo');
const {
    connectDatabase,
    insertOne,
    insertMany,
    findAll,
    findFemalesOver30,
    countDocuments,
    deleteManyPersons,
    updateManyPersons
} = require('./Week4Lab');
const app = express(); 
app.use(express.urlencoded({ extended: true }));
app.use(express.json()); 

app.get('/', (req, res) => {
    res.send('Hello! This is my first Express application.');
});

app.get('/about', (req, res) => {
    res.send('This is a basic Express application');
});

app.get('/student', (req, res) => {
    res.json({
        name: studentInfo.getName(),
        campus: studentInfo.Location(),
        dateOfBirth: studentInfo.dob,
        grade: studentInfo.Studentgrade(65)
    });
});

app.get('/users/:userId/books/:bookId', (req, res) => {
    res.json(req.params);
});

app.get('/GetStudents', (req, res) => {
    fs.readFile(path.join(__dirname, 'Students.json'), 'utf8', (err, data) => {
        if (err) {
            console.error('Error reading Students.json:', err);
            return res.status(500).json({
                status: false,
                statusCode: 500,
                message: 'Error reading Students.json'
            });
        }

        try {
            return res.status(200).json({
                status: true,
                statusCode: 200,
                requestedAt: new Date().toISOString(),
                requestUrl: req.originalUrl,
                requestMethod: req.method,
                studentData: JSON.parse(data)
            });
        } catch (error) {
            console.error('Invalid JSON in Students.json:', error);
            return res.status(500).json({
                status: false,
                statusCode: 500,
                message: 'Students.json contains invalid JSON'
            });
        }
    });
});

app.get('/GetStudent/:id', (req, res) => {
    if (!/^\d+$/.test(req.params.id)) {
        return res.status(400).json({
            status: false,
            statusCode: 400,
            message: 'Student id must be a number'
        });
    }

    fs.readFile(path.join(__dirname, 'Students.json'), 'utf8', (err, data) => {
        if (err) {
            console.error('Error reading Students.json:', err);
            return res.status(500).json({
                status: false,
                statusCode: 500,
                message: 'Error reading Students.json'
            });
        }

        let students;
        try {
            students = JSON.parse(data);
        } catch (parseError) {
            console.error('Invalid JSON in Students.json:', parseError);
            return res.status(500).json({
                status: false,
                statusCode: 500,
                message: 'Students.json contains invalid JSON'
            });
        }

        const studentKey = `Student${req.params.id}`;
        const student = Object.prototype.hasOwnProperty.call(students, studentKey)
            ? students[studentKey]
            : null;
        if (!student) {
            return res.status(404).json({
                status: false,
                statusCode: 404,
                message: 'Student Not Found',
                requestedAt: new Date().toISOString(),
                requestUrl: req.originalUrl,
                requestMethod: req.method
            });
        }

        return res.status(200).json(student);
    });
});
// showing html form 
app.get('/studentinfo', (req, res) => { 
res.sendFile(path.join(__dirname, 'studentinfo.html')); 
}); 
app.post('/submit-data', (req, res) => {
    const body = req.body || {};
    const firstName = typeof body.firstName === 'string' ? body.firstName.trim() : '';
    const lastName = typeof body.lastName === 'string' ? body.lastName.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const age = Number(body.myAge);
    const gender = body.gender;
    const submittedQualifications = body.Qual === undefined
        ? []
        : Array.isArray(body.Qual) ? body.Qual : [body.Qual];
    const allowedGenders = ['male', 'female', 'other'];
    const allowedQualifications = [
        'GCSE',
        'A-level',
        'Higher National Certificate',
        'HND',
        'B.Sc',
        'Master Degree',
        'PhD'
    ];

    if (!firstName || !lastName || !email || !Number.isInteger(age) || age < 1 || age > 120 ||
        !allowedGenders.includes(gender) ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        !submittedQualifications.every((qualification) =>
            allowedQualifications.includes(qualification))) {
        return res.status(400).json({
            status: false,
            message: 'Please provide valid names, email, age, gender, and qualifications.'
        });
    }

    return res.status(200).json({
        status: true,
        message: 'Form submitted successfully.',
        data: {
            name: `${firstName} ${lastName}`,
            email,
            age,
            gender,
            qualifications: submittedQualifications
        }
    });
});

// Database endpoints return a clear service-unavailable response until MongoDB connects.
app.use((req, res, next) => {
    if (req.path === '/insertOne' || req.path === '/insertMany' ||
        req.path === '/persons' || req.path === '/findFemalesOver30' ||
        req.path === '/countDocuments' || req.path === '/updateManyPersons' ||
        req.path === '/deleteManyPersons') {
        if (mongoose.connection.readyState !== 1) {
            return res.status(503).json({
                status: false,
                message: 'MongoDB is not connected. Check the database server and MONGO_URI.'
            });
        }
    }

    return next();
});

// Accept person details from PersonForm.html and create one database document.
app.post('/insertOne', async (req, res) => {
    try {
        const { name, age, gender, salary } = req.body;
        if (typeof name !== 'string' || !name.trim() ||
            !Number.isFinite(Number(age)) || !Number.isFinite(Number(salary)) ||
            typeof gender !== 'string' || !gender.trim()) {
            return res.status(400).json({
                status: false,
                message: 'Provide a name, numeric age and salary, and gender.'
            });
        }

        const result = await insertOne(name.trim(), Number(age), gender.trim(), Number(salary));
        return res.status(201).json({
            status: true,
            message: 'Person inserted successfully',
            data: result
        });
    } catch (error) {
        console.error('Error inserting person:', error);
        return res.status(500).json({ status: false, message: error.message });
    }
});

// Show the HTML form used to test POST /insertOne in a browser.
app.get('/Showform', (req, res) => {
    res.sendFile(path.join(__dirname, 'PersonForm.html'));
});

// Insert an array of people supplied in a JSON request body.
app.post('/insertMany', async (req, res) => {
    try {
        if (!Array.isArray(req.body.persons) || req.body.persons.length === 0) {
            return res.status(400).json({
                status: false,
                message: 'Send a non-empty persons array.'
            });
        }

        const result = await insertMany(req.body.persons);
        return res.status(201).json({
            status: true,
            message: 'People inserted successfully',
            data: result
        });
    } catch (error) {
        console.error('Error inserting people:', error);
        return res.status(500).json({ status: false, message: error.message });
    }
});

// Return every person document as JSON.
app.get('/persons', async (req, res) => {
    try {
        const result = await findAll();
        return res.status(200).json(result);
    } catch (error) {
        console.error('Error retrieving people:', error);
        return res.status(500).json({ status: false, message: error.message });
    }
});

// Return female people aged 30 or above as JSON.
app.get('/findFemalesOver30', async (req, res) => {
    try {
        const result = await findFemalesOver30();
        return res.status(200).json(result);
    } catch (error) {
        console.error('Error retrieving female people over 30:', error);
        return res.status(500).json({ status: false, message: error.message });
    }
});

// Return the collection's current document count.
app.get('/countDocuments', async (req, res) => {
    try {
        const count = await countDocuments();
        return res.status(200).json({ status: true, count });
    } catch (error) {
        console.error('Error counting people:', error);
        return res.status(500).json({ status: false, message: error.message });
    }
});

// Update all female people to the lab's fixed salary of 5555.
app.put('/updateManyPersons', async (req, res) => {
    try {
        const result = await updateManyPersons();
        return res.status(200).json({
            status: true,
            message: 'Female salaries updated successfully',
            data: result
        });
    } catch (error) {
        console.error('Error updating people:', error);
        return res.status(500).json({ status: false, message: error.message });
    }
});

// Delete people aged 45 or older, matching the Week 4 CRUD exercise.
app.delete('/deleteManyPersons', async (req, res) => {
    try {
        const result = await deleteManyPersons();
        return res.status(200).json({
            status: true,
            message: 'Matching people deleted',
            data: result
        });
    } catch (error) {
        console.error('Error deleting people:', error);
        return res.status(500).json({ status: false, message: error.message });
    }
});

const PORT = 5000;
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

connectDatabase()
    .then(() => console.log('Connected to MongoDB'))
    .catch((error) => {
        console.error('MongoDB connection failed:', error.message);
    });