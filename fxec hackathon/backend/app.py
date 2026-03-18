from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
import pickle
import os
import numpy as np

app = FastAPI(title="AI Health Prediction API")

# Setup CORS for development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load the trained model
MODEL_PATH = os.path.join(os.path.dirname(__file__), 'health_model.pkl')
model = None

@app.on_event("startup")
def load_model():
    global model
    try:
        with open(MODEL_PATH, 'rb') as f:
            model = pickle.load(f)
        print("Model loaded successfully.")
    except Exception as e:
        print(f"Error loading model: {e}")

# Define input schema
class PatientData(BaseModel):
    Age: int
    BMI: float
    Systolic_BP: float
    Diastolic_BP: float
    Cholesterol: float
    Heart_Rate: float
    Glucose: float
    Smoking: int  # 0 or 1

def generate_alerts(data: PatientData, risk_level: int):
    alerts = []
    
    # Blood Pressure Alerts
    if data.Systolic_BP > 140 or data.Diastolic_BP > 90:
        if risk_level == 2:
            alerts.append({"type": "critical", "message": "CRITICAL: Blood pressure is dangerously high. Immediate medical consultation is advised. Immediate reduction in sodium intake and stress management required."})
        else:
            alerts.append({"type": "warning", "message": "WARNING: Blood pressure is elevated. Monitor regularly and consider lifestyle changes."})
            
    # BMI Alerts
    if data.BMI > 30:
        alerts.append({"type": "warning", "message": "ACTION: BMI indicates obesity. Implementing a structured exercise and diet plan could significantly reduce your cardiovascular risk."})
    elif data.BMI > 25:
        alerts.append({"type": "info", "message": "NOTE: BMI is slightly above normal. Maintaining a healthy weight is beneficial."})

    # Cholesterol Alerts
    if data.Cholesterol > 240:
        alerts.append({"type": "warning", "message": "WARNING: High cholesterol detected. Limit saturated fats and dietary cholesterol."})
    elif data.Cholesterol > 200:
        alerts.append({"type": "info", "message": "NOTE: Cholesterol is borderline high. Consider a diet rich in omega-3 fatty acids."})

    # Glucose Alerts
    if data.Glucose > 140:
        alerts.append({"type": "critical", "message": "CRITICAL: Elevated fasting glucose levels detected. This may indicate pre-diabetes. Please consult a physician."})
        
    # Smoking Alerts
    if data.Smoking == 1:
        alerts.append({"type": "warning", "message": "ACTION: Smoking significantly multiplies your cardiovascular risk, especially combined with other factors. Consider cessation programs."})
        
    # General Risk Summary Alert
    if risk_level == 2:
        alerts.insert(0, {"type": "critical", "message": "OVERALL ASSESSMENT: HIGH RISK. Multiple severe risk factors detected. Urgent medical review is highly recommended."})
    elif risk_level == 1:
        alerts.insert(0, {"type": "warning", "message": "OVERALL ASSESSMENT: MODERATE RISK. Proceed with lifestyle improvements and regular checkups."})
    else:
        alerts.insert(0, {"type": "success", "message": "OVERALL ASSESSMENT: LOW RISK. Keep up the healthy lifestyle!"})
        if len(alerts) == 1:
            alerts.append({"type": "info", "message": "No specific actionable alerts at this time. Continue monitoring your health."})

    return alerts

def generate_ai_analysis(data: PatientData, risk_level: int):
    reasons = []
    if data.Systolic_BP > 140 or data.Diastolic_BP > 90:
        reasons.append("elevated blood pressure")
    if data.BMI > 25:
        reasons.append("a higher than optimal BMI")
    if data.Cholesterol > 200:
        reasons.append("elevated cholesterol levels")
    if data.Glucose > 100:
        reasons.append("higher fasting glucose")
    if data.Smoking == 1:
        reasons.append("smoking habits")

    if not reasons:
        reasons_str = "your overall profile"
    elif len(reasons) == 1:
        reasons_str = reasons[0]
    else:
        reasons_str = ", ".join(reasons[:-1]) + ", and " + reasons[-1]

    if risk_level == 2:
        reason_text = f"Based on your biometrics, your risk level is High. This is primarily due to {reasons_str}."
        diet = "For your diet, it is absolutely critical to adopt a heart-healthy, low-sodium regimen such as the DASH diet. Focus heavily on leafy greens, whole grains, lean proteins, and strictly avoid saturated fats, trans fats, and excess sugars."
    elif risk_level == 1:
        reason_text = f"Your predictive risk level is Medium. Contributing factors include {reasons_str}."
        diet = "I recommend the Mediterranean diet for you. Increase your intake of omega-3 rich fish, olive oil, nuts, fruits, and vegetables. Limit processed foods and red meats to improve your cardiovascular health."
    else:
        reason_text = "Great news! Your risk level is Low. Your biometrics show good cardiovascular health, with only minor or no significant risk factors present."
        diet = "To maintain this healthy state, continue a balanced diet rich in whole foods, fiber, and lean proteins. Stay hydrated and avoid excessive intake of ultra-processed snacks."

    return f"Hello! I am CardioSmart AI. {reason_text} <br><br>💡 <strong>Diet Recommendation:</strong> {diet}"

@app.post("/predict")
async def predict_risk(data: PatientData):
    if model is None:
        raise HTTPException(status_code=500, detail="Model is not loaded.")
        
    try:
        # Prepare data for prediction
        input_features = np.array([[
            data.Age,
            data.BMI,
            data.Systolic_BP,
            data.Diastolic_BP,
            data.Cholesterol,
            data.Heart_Rate,
            data.Glucose,
            data.Smoking
        ]])
        
        # Predict
        prediction = model.predict(input_features)[0]
        risk_level = int(prediction)
        
        # Generate personalized alerts
        alerts = generate_alerts(data, risk_level)
        
        # Recommendations
        recommendations = []
        if risk_level == 2:
            recommendations = [
                "Schedule an immediate appointment with a cardiologist.",
                "Begin tracking your blood pressure and heart rate daily.",
                "Adopt a strict low-sodium dietary regimen (e.g., DASH diet).",
                "Consult your healthcare provider before starting any new exercise routine.",
                "If you experience chest pain, shortness of breath, or dizziness, seek emergency medical care."
            ]
        elif risk_level == 1:
            recommendations = [
                "Schedule a check-up with your primary care physician to discuss your risk factors.",
                "Aim for at least 150 minutes of moderate aerobic exercise per week.",
                "Incorporate more fruits, vegetables, and whole grains into your diet.",
                "Monitor your blood pressure and cholesterol levels regularly."
            ]
        elif risk_level == 0:
            recommendations = [
                "Continue maintaining your healthy lifestyle and balanced diet.",
                "Ensure you get regular physical activity to keep your heart strong.",
                "Keep up with standard annual wellness check-ups."
            ]
        
        # AI Analysis Text
        ai_analysis = generate_ai_analysis(data, risk_level)
        
        risk_labels = {0: "Low", 1: "Medium", 2: "High"}
        
        return {
            "prediction": risk_level,
            "risk_label": risk_labels[risk_level],
            "alerts": alerts,
            "recommendations": recommendations,
            "ai_analysis": ai_analysis
        }
        
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

from fastapi import File, UploadFile
import random
import json
import hashlib

# Simple file-based DB for users
DB_PATH = os.path.join(os.path.dirname(__file__), 'users.json')

def load_users():
    if not os.path.exists(DB_PATH):
        return {}
    with open(DB_PATH, 'r') as f:
        return json.load(f)

def save_users(users):
    with open(DB_PATH, 'w') as f:
        json.dump(users, f)

# Make sure DB exists
if not os.path.exists(DB_PATH):
    save_users({})

def hash_password(password):
    return hashlib.sha256(password.encode()).hexdigest()

class UserRegister(BaseModel):
    name: str
    username: str
    password: str

class UserLogin(BaseModel):
    username: str
    password: str

@app.post("/register")
async def register(user: UserRegister):
    users = load_users()
    if user.username in users:
        raise HTTPException(status_code=400, detail="Username already exists")
    
    users[user.username] = {
        "name": user.name,
        "password_hash": hash_password(user.password)
    }
    save_users(users)
    return {"message": "Registration successful", "name": user.name}

@app.post("/login")
async def login(user: UserLogin):
    users = load_users()
    if user.username not in users:
        raise HTTPException(status_code=400, detail="Invalid username or password")
    
    stored_hash = users[user.username]['password_hash']
    if stored_hash != hash_password(user.password):
        raise HTTPException(status_code=400, detail="Invalid username or password")
        
    return {"message": "Login successful", "name": users[user.username]['name']}

@app.post("/upload-report")
async def upload_report(file: UploadFile = File(...)):
    """
    Simulates parsing an uploaded lab report (PDF/Image).
    In a real app, this would use OCR (like Tesseract) and NLP to extract these values.
    Here we return plausible randomized mock data to autofill the form.
    """
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided")
    
    # Simulate somewhat realistic variations based on the synthetic data distribution
    age = random.randint(30, 75)
    bmi = round(random.uniform(22.0, 35.0), 1)
    
    # Simulate extraction
    extracted_data = {
        "Age": age,
        "BMI": bmi,
        "Systolic_BP": int(random.normalvariate(125, 15) + (age * 0.1)),
        "Diastolic_BP": int(random.normalvariate(82, 10)),
        "Cholesterol": int(random.normalvariate(210, 30)),
        "Heart_Rate": int(random.normalvariate(72, 10)),
        "Glucose": int(random.normalvariate(105, 20)),
        "Smoking": random.choice([0, 0, 1])  # 33% chance of being a smoker
    }
    
    return {
        "filename": file.filename,
        "message": "Report successfully analyzed. Data extracted.",
        "data": extracted_data
    }

# Mount frontend static files
frontend_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'frontend')
os.makedirs(frontend_dir, exist_ok=True)
app.mount("/", StaticFiles(directory=frontend_dir, html=True), name="frontend")
