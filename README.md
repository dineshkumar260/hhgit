# Face Recognition Attendance (Demo)

This is a **browser-based demo** that uses face-api.js to perform face recognition in the browser and mark attendance automatically.

## What it does
- Staff uploads student photos (one frontal photo per student recommended).
- The app extracts face descriptors and stores them in your browser's localStorage.
- Start the camera to scan students in real-time. Recognized faces are marked *Present*.
- Click **Mark Absent** to mark all known students not currently seen as *Absent*.
- Export/import the database using the Export button.

## Important: Download Models
This project requires the pretrained models from the face-api.js project. Download them and place the `models/` folder into the project root (next to index.html).

Required model files (examples):
- face_recognition_model-weights_manifest.json and corresponding weight files
- face_landmark_68_model-weights_manifest.json and corresponding weight files
- ssd_mobilenetv1_model-weights_manifest.json and corresponding weight files

You can obtain models from the face-api.js repo's `weights`/`models` directory. Example source: the face-api.js GitHub repository (search for "weights" or "models").

After placing the models in `./models`, open `index.html` in a browser (Chrome/Edge recommended).

## How to run locally
1. Unzip the project.
2. Place the `models/` directory (downloaded separately) into the project folder.
3. Open `index.html` in a modern browser. Allow camera access when prompted.
4. Upload student photos, enter their names, then Start Camera.

## Limitations & Notes
- This is a demo: no server-side storage. All data is saved to browser localStorage.
- Face recognition quality depends on model choice & photo quality.
- For production, run a backend to securely store descriptors and attendance logs.
- If large models are required, use `tiny_face_detector` or server-side recognition for performance.
