import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score
import pickle
import os

# Generate synthetic health data for training
# Features: Age, BMI, Systolic_BP, Diastolic_BP, Cholesterol, Heart_Rate, Glucose, Smoking (0/1)
np.random.seed(42)

n_samples = 1000

# Generating somewhat realistic distributions
age = np.random.randint(25, 80, n_samples)
bmi = np.random.normal(28, 5, n_samples)
sys_bp = np.random.normal(120, 15, n_samples) + (age * 0.2)
dia_bp = np.random.normal(80, 10, n_samples) + (age * 0.1)
cholesterol = np.random.normal(200, 40, n_samples)
heart_rate = np.random.normal(75, 12, n_samples)
glucose = np.random.normal(100, 25, n_samples)
smoking = np.random.choice([0, 1], n_samples, p=[0.8, 0.2])

data = pd.DataFrame({
    'Age': age,
    'BMI': bmi,
    'Systolic_BP': sys_bp,
    'Diastolic_BP': dia_bp,
    'Cholesterol': cholesterol,
    'Heart_Rate': heart_rate,
    'Glucose': glucose,
    'Smoking': smoking
})

# Define health risk target variable based on arbitrary rules
# Condition 1: High BP
high_bp = (data['Systolic_BP'] > 140) | (data['Diastolic_BP'] > 90)
# Condition 2: High Cholesterol
high_chol = data['Cholesterol'] > 240
# Condition 3: Obesity & Smoking
high_risk_lifestyle = (data['BMI'] > 30) & (data['Smoking'] == 1)
# Condition 4: High Glucose
high_gluc = data['Glucose'] > 140

# Risk Score (0 = Low, 1 = Medium, 2 = High)
risk_scores = np.zeros(n_samples)

# Add points for each risk factor
points = high_bp.astype(int) + high_chol.astype(int) + high_risk_lifestyle.astype(int) + high_gluc.astype(int)

# Map points to risk tiers
risk_scores[points == 1] = 1 # Medium Risk
risk_scores[points >= 2] = 2 # High Risk

data['RiskLevel'] = risk_scores.astype(int)

# Split features and target
X = data.drop('RiskLevel', axis=1)
y = data['RiskLevel']

# Split train/test
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

# Train Random Forest
print("Training RandomForest model...")
model = RandomForestClassifier(n_estimators=100, random_state=42)
model.fit(X_train, y_train)

# Evaluate
preds = model.predict(X_test)
acc = accuracy_score(y_test, preds)
print(f"Model Accuracy on Test Set: {acc:.2f}")

# Save the model
model_path = os.path.join(os.path.dirname(__file__), 'health_model.pkl')
with open(model_path, 'wb') as f:
    pickle.dump(model, f)
print(f"Model saved to {model_path}")

# Display feature importances
importances = model.feature_importances_
for i, col in enumerate(X.columns):
    print(f"Feature '{col}': {importances[i]:.4f} importance")
