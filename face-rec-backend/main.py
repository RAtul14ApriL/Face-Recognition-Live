from fastapi import FastAPI, File, UploadFile, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from insightface.app import FaceAnalysis
import cv2
import numpy as np
import pickle
import os

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize InsightFace
face_app = FaceAnalysis(name="buffalo_l")
face_app.prepare(ctx_id=0, det_size=(640, 640))

# Path to store enrolled facial embeddings database
DB_FILE = "face_db.pkl"

def load_db():
    if os.path.exists(DB_FILE):
        with open(DB_FILE, "rb") as f:
            return pickle.load(f)
    return {}  # Format: {"Person Name": [embedding_vector_1, embedding_vector_2, ...]}

def save_db(db):
    with open(DB_FILE, "wb") as f:
        pickle.dump(db, f)

def cosine_similarity(embedding1, embedding2):
    """Calculates cosine similarity between two 512-d vectors."""
    dot_product = np.dot(embedding1, embedding2)
    norm_a = np.linalg.norm(embedding1)
    norm_b = np.linalg.norm(embedding2)
    return float(dot_product / (norm_a * norm_b))

@app.post("/enroll")
async def enroll_face(name: str = Form(...), file: UploadFile = File(...)):
    """Extract face embedding from webcam frame and register person."""
    contents = await file.read()
    nparr = np.frombuffer(contents, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

    faces = face_app.get(img)
    if not faces:
        raise HTTPException(status_code=400, detail="No face detected in the image.")

    # Get normalized embedding of the primary face
    embedding = faces[0].normed_embedding

    db = load_db()
    if name not in db:
        db[name] = []
    
    db[name].append(embedding)
    save_db(db)

    return {"status": "success", "message": f"Successfully enrolled face for {name}!"}

@app.post("/recognize")
async def recognize_face(file: UploadFile = File(...)):
    """Extract face embedding from webcam frame and find closest match in DB."""
    contents = await file.read()
    nparr = np.frombuffer(contents, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

    faces = face_app.get(img)
    if not faces:
        return {"faces": []}

    db = load_db()
    results = []

    # Cosine Similarity threshold (0.4 - 0.5 is standard for ArcFace)
    MATCH_THRESHOLD = 0.45

    for face in faces:
        target_embedding = face.normed_embedding
        best_match = "Unknown"
        best_similarity = 0.0

        for person_name, stored_embeddings in db.items():
            for stored_emb in stored_embeddings:
                sim = cosine_similarity(target_embedding, stored_emb)
                if sim > best_similarity:
                    best_similarity = sim
                    if sim >= MATCH_THRESHOLD:
                        best_match = person_name

        results.append({
            "name": best_match,
            "similarity": float(best_similarity),
            "bbox": face.bbox.astype(int).tolist()
        })

    return {"faces": results}