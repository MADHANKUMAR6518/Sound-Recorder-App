document.addEventListener('DOMContentLoaded', function() {
    // DOM Elements
    const startBtn = document.getElementById('startBtn');
    const stopBtn = document.getElementById('stopBtn');
    const status = document.getElementById('status');
    const timer = document.getElementById('timer');
    const saveDialog = document.getElementById('saveDialog');
    const recordingName = document.getElementById('recordingName');
    const recordingsList = document.getElementById('recordingsList');
    const player = document.getElementById('player');
    
    // Player elements
    const playPauseBtn = document.getElementById('playPauseBtn');
    const skipBackBtn = document.getElementById('skipBackBtn');
    const skipForwardBtn = document.getElementById('skipForwardBtn');
    const stopPlaybackBtn = document.getElementById('stopPlaybackBtn');
    const progressBar = document.getElementById('progressBar');
    const currentTimeDisplay = document.getElementById('currentTime');
    const durationDisplay = document.getElementById('duration');
    const volumeControl = document.getElementById('volumeControl');
    
    // Audio variables
    let mediaRecorder;
    let audioChunks = [];
    let audioBlob;
    let audioUrl;
    let audio = new Audio();
    let startTime;
    let timerInterval;
    let isPlaying = false;
    let progressInterval;
    
    // Initialize the app
    loadRecordings();
    
    // Event Listeners
    startBtn.addEventListener('click', startRecording);
    stopBtn.addEventListener('click', stopRecording);
    playPauseBtn.addEventListener('click', togglePlayPause);
    skipBackBtn.addEventListener('click', skipBackward);
    skipForwardBtn.addEventListener('click', skipForward);
    stopPlaybackBtn.addEventListener('click', stopPlayback);
    progressBar.addEventListener('input', seekAudio);
    volumeControl.addEventListener('input', setVolume);
    
    // Save dialog buttons
    document.getElementById('saveBtn').addEventListener('click', saveRecording);
    document.getElementById('cancelSaveBtn').addEventListener('click', cancelSave);
    
    // Start Recording
    function startRecording() {
        // Reset previous recording
        audioChunks = [];
        
        // Request microphone access
        navigator.mediaDevices.getUserMedia({ audio: true })
            .then(stream => {
                status.textContent = "Recording...";
                startBtn.disabled = true;
                stopBtn.disabled = false;
                
                // Hide player if visible
                player.style.display = 'none';
                
                // Create media recorder
                mediaRecorder = new MediaRecorder(stream);
                
                // Collect audio data
                mediaRecorder.ondataavailable = event => {
                    if (event.data.size > 0) {
                        audioChunks.push(event.data);
                    }
                };
                
                // When recording stops
                mediaRecorder.onstop = () => {
                    audioBlob = new Blob(audioChunks, { type: 'audio/wav' });
                    audioUrl = URL.createObjectURL(audioBlob);
                    audio.src = audioUrl;
                    
                    // Set up audio event listeners
                    audio.onloadedmetadata = () => {
                        durationDisplay.textContent = formatTime(audio.duration);
                    };
                    
                    audio.onended = () => {
                        stopPlayback();
                        status.textContent = "Recording ready to save";
                    };
                    
                    // Show save dialog
                    saveDialog.style.display = 'block';
                };
                
                // Start recording
                mediaRecorder.start(100); // Collect data every 100ms
                
                // Start timer
                startTime = Date.now();
                timerInterval = setInterval(updateTimer, 1000);
                updateTimer();
            })
            .catch(err => {
                console.error("Error accessing microphone:", err);
                status.textContent = "Error accessing microphone";
            });
    }
    
    // Stop Recording
    function stopRecording() {
        if (mediaRecorder && mediaRecorder.state !== 'inactive') {
            mediaRecorder.stop();
            clearInterval(timerInterval);
            status.textContent = "Processing recording...";
            startBtn.disabled = false;
            stopBtn.disabled = true;
            
            // Stop all tracks in the stream
            mediaRecorder.stream.getTracks().forEach(track => track.stop());
        }
    }
    
    // Toggle Play/Pause
    function togglePlayPause() {
        if (isPlaying) {
            audio.pause();
            playPauseBtn.innerHTML = '<i class="fas fa-play"></i>';
            isPlaying = false;
            clearInterval(progressInterval);
            status.textContent = "Playback paused";
        } else {
            audio.play();
            playPauseBtn.innerHTML = '<i class="fas fa-pause"></i>';
            isPlaying = true;
            progressInterval = setInterval(updateProgressBar, 1000);
            status.textContent = "Playing recording...";
        }
    }
    
    // Skip Backward 5 seconds
    function skipBackward() {
        if (audio.src) {
            audio.currentTime = Math.max(0, audio.currentTime - 5);
            updateProgressBar();
        }
    }
    
    // Skip Forward 5 seconds
    function skipForward() {
        if (audio.src) {
            audio.currentTime = Math.min(audio.duration, audio.currentTime + 5);
            updateProgressBar();
        }
    }
    
    // Stop Playback
    function stopPlayback() {
        if (audio.src) {
            audio.pause();
            audio.currentTime = 0;
            playPauseBtn.innerHTML = '<i class="fas fa-play"></i>';
            isPlaying = false;
            clearInterval(progressInterval);
            updateProgressBar();
            status.textContent = "Playback stopped";
        }
    }
    
    // Seek Audio
    function seekAudio() {
        if (audio.src) {
            audio.currentTime = (progressBar.value / 100) * audio.duration;
        }
    }
    
    // Set Volume
    function setVolume() {
        audio.volume = volumeControl.value;
    }
    
    // Update Progress Bar
    function updateProgressBar() {
        if (audio.src && !isNaN(audio.duration)) {
            const progress = (audio.currentTime / audio.duration) * 100;
            progressBar.value = progress;
            currentTimeDisplay.textContent = formatTime(audio.currentTime);
        }
    }
    
    // Format time (seconds to MM:SS)
    function formatTime(seconds) {
        const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
        const secs = Math.floor(seconds % 60).toString().padStart(2, '0');
        return `${mins}:${secs}`;
    }
    
    // Update Timer
    function updateTimer() {
        const elapsed = Math.floor((Date.now() - startTime) / 1000);
        timer.textContent = formatTime(elapsed);
    }
    
    // Save Recording
    function saveRecording() {
        const name = recordingName.value.trim();
        if (!name) {
            alert("Please enter a name for your recording");
            return;
        }

        // Create a unique ID for the recording
        const id = Date.now().toString();
        
        // Create a reader to convert blob to base64
        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = function() {
            const base64data = reader.result.split(',')[1]; // Remove the data URL prefix
            
            // Get existing recordings or create new array
            const recordings = JSON.parse(localStorage.getItem('recordings')) || [];
            
            // Add new recording
            recordings.push({
                id: id,
                name: name,
                data: base64data,
                date: new Date().toISOString(),
                type: 'audio/wav'
            });
            
            // Save to local storage
            localStorage.setItem('recordings', JSON.stringify(recordings));
            
            // Reset and hide dialog
            recordingName.value = '';
            saveDialog.style.display = 'none';
            
            // Show player with the new recording
            setupPlayer(audioUrl, name);
            
            // Reload recordings list
            loadRecordings();
            
            status.textContent = `"${name}" saved successfully`;
        };
    }
    
    // Setup Player
    function setupPlayer(url, name) {
        audio.src = url;
        player.style.display = 'block';
        
        // When metadata is loaded
        audio.onloadedmetadata = () => {
            durationDisplay.textContent = formatTime(audio.duration);
            progressBar.value = 0;
            currentTimeDisplay.textContent = '00:00';
        };
        
        // Reset playback controls
        playPauseBtn.innerHTML = '<i class="fas fa-play"></i>';
        isPlaying = false;
        
        status.textContent = `"${name}" ready to play`;
    }
    
    // Cancel Save
    function cancelSave() {
        recordingName.value = '';
        saveDialog.style.display = 'none';
        
        // Show player with the unsaved recording
        if (audioUrl) {
            setupPlayer(audioUrl, "Current Recording");
        }
        
        status.textContent = "Save cancelled";
    }
    
    // Load Saved Recordings
    function loadRecordings() {
        const recordings = JSON.parse(localStorage.getItem('recordings')) || [];
        recordingsList.innerHTML = '';
        
        if (recordings.length === 0) {
            recordingsList.innerHTML = '<li class="no-recordings">No recordings saved yet</li>';
            return;
        }
        
        // Sort by date (newest first)
        recordings.sort((a, b) => new Date(b.date) - new Date(a.date));
        
        recordings.forEach(recording => {
            const li = document.createElement('li');
            
            const itemDiv = document.createElement('div');
            itemDiv.className = 'recording-item';
            
            const nameSpan = document.createElement('span');
            nameSpan.className = 'recording-name';
            nameSpan.textContent = recording.name;
            
            const dateSpan = document.createElement('span');
            dateSpan.className = 'recording-date';
            const date = new Date(recording.date);
            dateSpan.textContent = date.toLocaleString();
            
            const actionsDiv = document.createElement('div');
            actionsDiv.className = 'recording-actions';
            
            const playButton = document.createElement('button');
            playButton.className = 'action-btn play-btn';
            playButton.innerHTML = '<i class="fas fa-play"></i> Play';
            playButton.onclick = () => playSavedRecording(recording);
            
            const deleteButton = document.createElement('button');
            deleteButton.className = 'action-btn delete-btn';
            deleteButton.innerHTML = '<i class="fas fa-trash"></i> Delete';
            deleteButton.onclick = () => deleteRecording(recording.id);
            
            actionsDiv.appendChild(playButton);
            actionsDiv.appendChild(deleteButton);
            itemDiv.appendChild(nameSpan);
            itemDiv.appendChild(dateSpan);
            li.appendChild(itemDiv);
            li.appendChild(actionsDiv);
            
            recordingsList.appendChild(li);
        });
    }
    
    // Play Saved Recording
    function playSavedRecording(recording) {
        // Reconstruct the data URL
        const audioUrl = `data:${recording.type};base64,${recording.data}`;
        setupPlayer(audioUrl, recording.name);
        
        // Play immediately
        togglePlayPause();
    }
    
    // Delete Recording
    function deleteRecording(id) {
        if (confirm("Are you sure you want to delete this recording?")) {
            let recordings = JSON.parse(localStorage.getItem('recordings')) || [];
            recordings = recordings.filter(rec => rec.id !== id);
            localStorage.setItem('recordings', JSON.stringify(recordings));
            loadRecordings();
            status.textContent = "Recording deleted";
        }
    }
});