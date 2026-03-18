// Google Sign-In Callback Logic
window.handleCredentialResponse = (response) => {
    // Decode the Google JWT Token
    const base64Url = response.credential.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(window.atob(base64).split('').map(function(c) {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));

    const responsePayload = JSON.parse(jsonPayload);
    
    // Update Profile UI
    document.getElementById('userName').textContent = responsePayload.name;
    document.getElementById('userAvatar').src = responsePayload.picture;
    document.getElementById('userProfile').classList.remove('hidden');
    
    // Switch Views
    document.getElementById('loginContainer').classList.add('hidden');
    document.getElementById('mainDashboard').classList.remove('hidden');
};

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('predictionForm');
    const resultsSection = document.getElementById('resultsSection');
    const loadingOverlay = document.getElementById('loadingOverlay');
    const submitBtn = document.getElementById('submitBtn');
    const btnText = submitBtn.querySelector('span');
    const btnLoader = document.getElementById('btnLoader');
    
    // Auth Forms & Toggling
    const standardLoginForm = document.getElementById('standardLoginForm');
    const standardRegisterForm = document.getElementById('standardRegisterForm');
    const showRegisterLink = document.getElementById('showRegisterLink');
    const showLoginLink = document.getElementById('showLoginLink');
    const loginError = document.getElementById('loginError');
    const registerError = document.getElementById('registerError');
    const authTitle = document.getElementById('authTitle');
    const authDesc = document.getElementById('authDesc');

    if (showRegisterLink && showLoginLink) {
        showRegisterLink.addEventListener('click', (e) => {
            e.preventDefault();
            standardLoginForm.classList.add('hidden');
            standardRegisterForm.classList.remove('hidden');
            authTitle.textContent = "Create Account";
            authDesc.textContent = "Join CardioSmart AI today.";
            loginError.style.display = 'none';
        });

        showLoginLink.addEventListener('click', (e) => {
            e.preventDefault();
            standardRegisterForm.classList.add('hidden');
            standardLoginForm.classList.remove('hidden');
            authTitle.textContent = "Secure Access";
            authDesc.textContent = "Please sign in to access your predictive health dashboard.";
            registerError.style.display = 'none';
        });
    }

    if (standardRegisterForm) {
        standardRegisterForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const name = document.getElementById('regName').value;
            const username = document.getElementById('regUsername').value;
            const password = document.getElementById('regPassword').value;

            try {
                const response = await fetch('http://localhost:8000/register', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name, username, password })
                });

                const data = await response.json();
                if (!response.ok) throw new Error(data.detail || 'Registration failed');

                // Auto-login on success
                document.getElementById('userName').textContent = data.name;
                document.getElementById('userAvatar').src = `https://ui-avatars.com/api/?name=${data.name}&background=6366f1&color=fff`;
                document.getElementById('userProfile').classList.remove('hidden');
                document.getElementById('loginContainer').classList.add('hidden');
                document.getElementById('mainDashboard').classList.remove('hidden');
                
            } catch (error) {
                registerError.textContent = error.message;
                registerError.style.display = 'block';
            }
        });
    }

    if (standardLoginForm) {
        standardLoginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const username = document.getElementById('loginUsername').value;
            const password = document.getElementById('loginPassword').value;

            try {
                const response = await fetch('http://localhost:8000/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username, password })
                });

                const data = await response.json();
                if (!response.ok) throw new Error(data.detail || 'Login failed');

                // Success
                document.getElementById('userName').textContent = data.name;
                document.getElementById('userAvatar').src = `https://ui-avatars.com/api/?name=${data.name}&background=6366f1&color=fff`;
                document.getElementById('userProfile').classList.remove('hidden');
                document.getElementById('loginContainer').classList.add('hidden');
                document.getElementById('mainDashboard').classList.remove('hidden');
                
            } catch (error) {
                loginError.textContent = error.message;
                loginError.style.display = 'block';
            }
        });
    }

    // Logout Logic
    const logoutBtn = document.getElementById('logoutBtn');
    if(logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            // Hide dashboard & profile
            document.getElementById('userProfile').classList.add('hidden');
            document.getElementById('mainDashboard').classList.add('hidden');
            
            // Show login screen
            document.getElementById('loginContainer').classList.remove('hidden');
            
            // Reset form and results
            form.reset();
            resultsSection.classList.add('hidden');
            if (document.getElementById('uploadSuccess')) {
                document.getElementById('uploadSuccess').classList.add('hidden');
            }
            if (document.getElementById('dropZone')) {
                document.getElementById('dropZone').style.display = 'block';
            }
        });
    }

    // Upload Elements
    const dropZone = document.getElementById('dropZone');
    const fileInput = document.getElementById('fileInput');
    const uploadLoading = document.getElementById('uploadLoading');
    const uploadSuccess = document.getElementById('uploadSuccess');

    // UI Elements for Results
    const riskLevelText = document.getElementById('riskLevelText');
    const progressCircle = document.querySelector('.progress-ring__circle');
    const alertsList = document.getElementById('alertsList');
    
    // Circle math
    const radius = progressCircle.r.baseVal.value;
    const circumference = radius * 2 * Math.PI;
    progressCircle.style.strokeDasharray = `${circumference} ${circumference}`;
    progressCircle.style.strokeDashoffset = circumference;

    // --- Upload Logic ---
    
    // Drag and drop styles
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => dropZone.classList.add('drag-over'), false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => dropZone.classList.remove('drag-over'), false);
    });

    // Handle dropped files
    dropZone.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        const files = dt.files;
        handleFiles(files);
    });

    // Handle selected files
    fileInput.addEventListener('change', function() {
        handleFiles(this.files);
    });

    async function handleFiles(files) {
        if (!files || files.length === 0) return;
        
        const file = files[0];
        // Validate type roughly
        const validTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
        if (!validTypes.includes(file.type)) {
            alert("Please upload a valid PDF or Image file.");
            return;
        }

        const formData = new FormData();
        formData.append('file', file);

        // UI Updates
        uploadLoading.classList.remove('hidden');
        uploadSuccess.classList.add('hidden');
        dropZone.style.display = 'none';

        try {
            const response = await fetch('http://localhost:8000/upload-report', {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                throw new Error('Upload failed');
            }

            const result = await response.json();
            
            // Auto-fill form fields
            const data = result.data;
            if(data) {
                document.getElementById('Age').value = data.Age;
                document.getElementById('BMI').value = data.BMI;
                document.getElementById('Systolic_BP').value = data.Systolic_BP;
                document.getElementById('Diastolic_BP').value = data.Diastolic_BP;
                document.getElementById('Cholesterol').value = data.Cholesterol;
                document.getElementById('Heart_Rate').value = data.Heart_Rate;
                document.getElementById('Glucose').value = data.Glucose;
                document.getElementById('Smoking').value = data.Smoking;
            }

            // Success UI
            uploadLoading.classList.add('hidden');
            uploadSuccess.classList.remove('hidden');
            
            // Allow re-upload after a few seconds
            setTimeout(() => {
                uploadSuccess.classList.add('hidden');
                dropZone.style.display = 'block';
                fileInput.value = ''; // reset
            }, 5000);

        } catch (error) {
            console.error('Error uploading file:', error);
            alert('Failed to analyze the report. Ensure the backend is running at localhost:8000.');
            uploadLoading.classList.add('hidden');
            dropZone.style.display = 'block';
        }
    }

    // --- Form Submit Logic ---

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        // Show loading state
        loadingOverlay.classList.remove('hidden');
        submitBtn.disabled = true;
        
        // Gather data
        const formData = new FormData(form);
        const data = {
            Age: parseInt(formData.get('Age')),
            BMI: parseFloat(formData.get('BMI')),
            Systolic_BP: parseFloat(formData.get('Systolic_BP')),
            Diastolic_BP: parseFloat(formData.get('Diastolic_BP')),
            Cholesterol: parseFloat(formData.get('Cholesterol')),
            Heart_Rate: parseFloat(formData.get('Heart_Rate')),
            Glucose: parseFloat(formData.get('Glucose')),
            Smoking: parseInt(formData.get('Smoking'))
        };

        try {
            // Adjust port if your backend runs on a different port!
            const response = await fetch('http://localhost:8000/predict', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(data)
            });

            if (!response.ok) {
                throw new Error('Network response was not ok');
            }

            const result = await response.json();
            
            // Artificial delay for smooth UX transition
            setTimeout(() => {
                displayResults(result);
                loadingOverlay.classList.add('hidden');
                submitBtn.disabled = false;
            }, 800);

        } catch (error) {
            console.error('Error fetching prediction:', error);
            alert('Failed to connect to the prediction server. Ensure the backend is running at localhost:8000.');
            loadingOverlay.classList.add('hidden');
            submitBtn.disabled = false;
        }
    });

    function displayResults(data) {
        // Show results section
        resultsSection.classList.remove('hidden');
        
        // Scroll to results on mobile
        if(window.innerWidth <= 900) {
            resultsSection.scrollIntoView({ behavior: 'smooth' });
        }

        // Apply Risk Level Text & Color
        riskLevelText.textContent = data.risk_label;
        
        // Map risk level to circle progress and color
        // Low: 0, Medium: 1, High: 2
        let percent = 0;
        let color = '';
        
        switch(data.prediction) {
            case 0:
                percent = 30; // 30% full for low
                color = 'var(--risk-low)';
                break;
            case 1:
                percent = 65; // 65% full for medium
                color = 'var(--risk-medium)';
                break;
            case 2:
                percent = 95; // 95% full for high
                color = 'var(--risk-high)';
                break;
        }

        // Animate Circle Stroke
        const offset = circumference - (percent / 100) * circumference;
        progressCircle.style.stroke = color;
        // Reset animation trick
        progressCircle.style.strokeDashoffset = circumference;
        setTimeout(() => {
            progressCircle.style.strokeDashoffset = offset;
        }, 100);

        riskLevelText.style.color = color;

        // Populate Alerts
        alertsList.innerHTML = '';
        
        data.alerts.forEach((alert, index) => {
            const delay = index * 0.15; // Staggered animation
            const alertEl = document.createElement('div');
            alertEl.className = `alert-card alert-type-${alert.type}`;
            alertEl.style.animationDelay = `${delay}s`;
            
            // Add icon based on type
            let icon = '';
            if(alert.type === 'critical') icon = '⚠️ ';
            if(alert.type === 'warning') icon = '⚡ ';
            if(alert.type === 'info') icon = '💡 ';
            if(alert.type === 'success') icon = '✅ ';
            
            alertEl.innerHTML = `<strong>${icon}</strong> ${alert.message}`;
            alertsList.appendChild(alertEl);
        });

        // Populate Recommendations
        const recommendationsContainer = document.getElementById('recommendationsContainer');
        const recommendationsList = document.getElementById('recommendationsList');
        
        if (data.recommendations && data.recommendations.length > 0) {
            recommendationsContainer.classList.remove('hidden');
            recommendationsList.innerHTML = '';
            
            const recommendationsTitle = recommendationsContainer.querySelector('h3');
            if (recommendationsTitle) {
                if (data.prediction === 2) {
                    recommendationsTitle.textContent = 'Urgent Expert Recommendations';
                } else if (data.prediction === 1) {
                    recommendationsTitle.textContent = 'Preventative Recommendations';
                } else {
                    recommendationsTitle.textContent = 'Healthy Lifestyle Recommendations';
                }
            }
            
            data.recommendations.forEach((rec, index) => {
                const li = document.createElement('li');
                li.textContent = rec;
                li.style.animationDelay = `${(data.alerts.length * 0.15) + (index * 0.15)}s`;
                recommendationsList.appendChild(li);
            });
        } else {
            recommendationsContainer.classList.add('hidden');
        }

        // Setup AI Chat Analysis
        const aiChatContainer = document.querySelector('.ai-chat-container');
        const aiMessageText = document.getElementById('aiMessageText');
        
        if (data.ai_analysis && aiMessageText) {
            aiChatContainer.classList.remove('hidden');
            aiMessageText.innerHTML = ''; // clear previous
            
            let i = 0;
            const text = data.ai_analysis;
            let isTag = false;
            let currentContent = '';

            function typeWriter() {
                if (i < text.length) {
                    let char = text.charAt(i);
                    if (char === '<') isTag = true;
                    
                    currentContent += char;
                    aiMessageText.innerHTML = currentContent + '<span style="animation: blink 1s step-end infinite; border-right: 2px solid #fff;"></span>';
                    i++;
                    
                    if (isTag) {
                        if (char === '>') isTag = false;
                        typeWriter(); // no delay for tags
                    } else {
                        setTimeout(typeWriter, 15);
                    }
                } else {
                    aiMessageText.innerHTML = currentContent; // remove cursor
                }
            }
            
            // start typing after a small delay
            setTimeout(typeWriter, 500);
        } else if (aiChatContainer) {
            aiChatContainer.classList.add('hidden');
        }

        // Show download button
        const downloadBtn = document.getElementById('downloadReportBtn');
        if (downloadBtn) {
            downloadBtn.classList.remove('hidden');
            
            // Generate PDF logic
            downloadBtn.onclick = () => {
                const { jsPDF } = window.jspdf;
                const doc = new jsPDF();
                
                // Add Header
                doc.setFontSize(22);
                doc.setTextColor(99, 102, 241); // primary color
                doc.text("CardioSmart AI - Health Report", 20, 20);
                
                // Add Risk Level
                doc.setFontSize(14);
                doc.setTextColor(0, 0, 0);
                doc.text(`Risk Level Assessment: ${data.risk_label}`, 20, 35);
                
                // Add Biometrics Table Data
                doc.setFontSize(16);
                doc.setTextColor(99, 102, 241);
                doc.text("Patient Biometrics:", 20, 50);
                
                doc.setFontSize(12);
                doc.setTextColor(50, 50, 50);
                let yPos = 60;
                
                // Grab actual input data
                const inputs = {
                    'Age': document.getElementById('Age').value,
                    'BMI': document.getElementById('BMI').value,
                    'Systolic BP': document.getElementById('Systolic_BP').value,
                    'Diastolic BP': document.getElementById('Diastolic_BP').value,
                    'Cholesterol': document.getElementById('Cholesterol').value,
                    'Heart Rate': document.getElementById('Heart_Rate').value,
                    'Glucose': document.getElementById('Glucose').value,
                    'Smoking': document.getElementById('Smoking').value === '1' ? 'Yes' : 'No'
                };
                
                Object.entries(inputs).forEach(([key, value]) => {
                    doc.text(`${key}: ${value}`, 20, yPos);
                    yPos += 8;
                });
                
                // Add specific alerts
                if (data.alerts && data.alerts.length > 0) {
                    yPos += 5;
                    doc.setFontSize(16);
                    doc.setTextColor(99, 102, 241);
                    doc.text("AI Risk Alerts:", 20, yPos);
                    yPos += 10;
                    
                    doc.setFontSize(10);
                    doc.setTextColor(0, 0, 0);
                    data.alerts.forEach(alert => {
                        const splitTitle = doc.splitTextToSize(`- ${alert.message}`, 170);
                        doc.text(splitTitle, 20, yPos);
                        yPos += (splitTitle.length * 6) + 2;
                        
                        // Add new page if needed
                        if (yPos >= 280) {
                            doc.addPage();
                            yPos = 20;
                        }
                    });
                }
                
                // Add Expert/Preventative Recommendations
                if (data.recommendations && data.recommendations.length > 0) {
                    yPos += 5;
                    // Add new page if tight fit
                    if (yPos >= 250) {
                        doc.addPage();
                        yPos = 20;
                    }
                    doc.setFontSize(16);
                    doc.setTextColor(99, 102, 241);
                    doc.text("Recommendations & Diet:", 20, yPos);
                    yPos += 10;
                    
                    doc.setFontSize(10);
                    doc.setTextColor(0, 0, 0);
                    data.recommendations.forEach(rec => {
                        const splitRec = doc.splitTextToSize(`* ${rec}`, 170);
                        doc.text(splitRec, 20, yPos);
                        yPos += (splitRec.length * 6) + 2;
                        
                        if (yPos >= 280) {
                            doc.addPage();
                            yPos = 20;
                        }
                    });
                }
                
                // Add AI Buddy Analysis
                if (data.ai_analysis) {
                    yPos += 5;
                    if (yPos >= 240) {
                        doc.addPage();
                        yPos = 20;
                    }
                    doc.setFontSize(16);
                    doc.setTextColor(99, 102, 241);
                    doc.text("AI Health Buddy Analysis:", 20, yPos);
                    yPos += 10;
                    
                    doc.setFontSize(10);
                    doc.setTextColor(0, 0, 0);
                    // Strip HTML tags for PDF
                    const plainTextAnalysis = data.ai_analysis.replace(/<[^>]*>?/gm, '');
                    const splitAnalysis = doc.splitTextToSize(plainTextAnalysis, 170);
                    doc.text(splitAnalysis, 20, yPos);
                }

                // Save PDF
                doc.save('CardioSmart_Risk_Report.pdf');
            };
        }
    }
});
