const socket = io.connect("https://securevideoconferencertc.onrender.com/");
let localStream;
let peers = {};
let room;

const localVideo = document.getElementById("localVideo");
const roomInput = document.getElementById("roomInput");
const joinBtn = document.getElementById("joinBtn");

joinBtn.onclick = async () => {
  room = roomInput.value.trim();
  if (!room) return alert("Please enter a valid private key or room code.");
  socket.emit("join-room", room);
  document.querySelector(".room-input").style.display = "none";
  await startVideo();
};

async function startVideo() {
  localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
  localVideo.srcObject = localStream;
}

socket.on("user-connected", userId => {
  console.log("New user connected:", userId);
  const peer = createPeer(userId);
  peers[userId] = peer;
  localStream.getTracks().forEach(track => peer.addTrack(track, localStream));
});

socket.on("offer", async data => {
  const peer = createPeer(data.from, false);
  peers[data.from] = peer;
  await peer.setRemoteDescription(new RTCSessionDescription(data.offer));
  const answer = await peer.createAnswer();
  await peer.setLocalDescription(answer);
  socket.emit("answer", { to: data.from, answer });
});

socket.on("answer", async data => {
  const peer = peers[data.from];
  if (peer) await peer.setRemoteDescription(new RTCSessionDescription(data.answer));
});

socket.on("candidate", async data => {
  const peer = peers[data.from];
  if (peer) await peer.addIceCandidate(new RTCIceCandidate(data.candidate));
});

socket.on("user-disconnected", userId => {
  if (peers[userId]) peers[userId].close();
  delete peers[userId];
  const video = document.getElementById(userId);
  if (video) video.remove();
});

function createPeer(userId, isInitiator = true) {
  const peer = new RTCPeerConnection({
    iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
  });

  peer.onicecandidate = event => {
    if (event.candidate)
      socket.emit("candidate", { to: userId, candidate: event.candidate });
  };

  peer.ontrack = event => {
    let video = document.getElementById(userId);
    if (!video) {
      video = document.createElement("video");
      video.id = userId;
      video.autoplay = true;
      video.playsInline = true;
      document.getElementById("videos").appendChild(video);
    }
    video.srcObject = event.streams[0];
  };

  if (isInitiator) {
    peer.onnegotiationneeded = async () => {
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      socket.emit("offer", { to: userId, offer });
    };
  }

  return peer;
}
