const express = require("express");
const app = express();
const http = require("http").createServer(app);
const io = require("socket.io")(http, {
  cors: { origin: "*" }
});

app.use(express.static("public"));

io.on("connection", socket => {
  console.log("New user connected:", socket.id);

  socket.on("join-room", room => {
    socket.join(room);
    socket.to(room).emit("user-connected", socket.id);

    socket.on("offer", data => {
      socket.to(data.to).emit("offer", { from: socket.id, offer: data.offer });
    });

    socket.on("answer", data => {
      socket.to(data.to).emit("answer", { from: socket.id, answer: data.answer });
    });

    socket.on("candidate", data => {
      socket.to(data.to).emit("candidate", { from: socket.id, candidate: data.candidate });
    });

    socket.on("disconnect", () => {
      socket.to(room).emit("user-disconnected", socket.id);
      console.log("User disconnected:", socket.id);
    });
  });
});

const PORT = process.env.PORT || 3000;
http.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));

