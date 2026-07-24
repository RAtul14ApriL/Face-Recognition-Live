import cv2
import numpy as np
import insightface
from insightface.app import FaceAnalysis

class FaceEngine:
    def __init__(self, name="buffalo_l", ctx_id=0):
        #Initializes RetinaFace detection & ArcFace embedding models.
        #ctx_id: -1 for CPU, 0 for GPU
        
        # Load pre-trained models (downloads automatically on first run)
        self.app = FaceAnalysis(name=name, providers=['CPUExecutionProvider'])
        self.app.prepare(ctx_id=ctx_id, det_size=(640, 640))

    def process_image(self, image_bytes: bytes):
        #Converts raw byte input into OpenCV BGR image and extracts face embeddings.
        # Decode image bytes to OpenCV format
        nparr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

        if img is None:
            raise ValueError("Invalid image file.")

        # Detect faces and extract 512-dimensional embeddings
        faces = self.app.get(img)
        
        results = []
        for face in faces:
            results.append({
                "bbox": face.bbox.astype(int).tolist(),  # [x1, y1, x2, y2]
                "confidence": float(face.det_score),
                "embedding": face.embedding.tolist()    # 512-D float list
            })
            
        return results

    @staticmethod
    def cosine_similarity(embedding1, embedding2):
        #Calculates similarity score between two 512-D vector embeddings.
        a = np.array(embedding1)
        b = np.array(embedding2)
        return float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b)))