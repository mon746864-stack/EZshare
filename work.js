// 1. เปิดระบบท่อส่งข้อมูลกลางคลาวด์ Firebase ของคุณเอง 
const firebaseConfig = {
    databaseURL: "https://arena-share-live-default-rtdb.firebaseio.com"
};
firebase.initializeApp(firebaseConfig);
const database = firebase.database();

let map;
let myEmail = "";
let friendEmail = "";
let chatRoomId = ""; // จัดระเบียบรหัสชื่อห้องสะกดด้วยตัว d พิมพ์เล็กเหมือนกันทั่งไฟล์
let markers = {}; 

function cleanEmail(email) {
    return email.replace(/[@.]/g, "_");
}

// 2. ฟังก์ชันเมื่อกดปุ่มเข้าสู่สนาม (คำสั่งสลับหน้าเว็บอย่างเสถียร)
function goToApp() {
    let myEmailValue = document.getElementById('my-email-input').value.trim().toLowerCase();
    let friendEmailValue = document.getElementById('friend-email-input').value.trim().toLowerCase();
    
    // ตรวจสอบเช็กการกรอกข้อมูล
    if(myEmailValue === "" || friendEmailValue === "") {
        alert("❌ โปรดกรอกอีเมลของคุณและเพื่อนให้ครบถ้วนก่อนเข้าใช้งานครับ");
        return;
    }

    myEmail = myEmailValue;
    friendEmail = friendEmailValue;

    // คำนวณรหัสสร้างห้องแชทคู่แบบตัดสัญลักษญ์พิเศษ (ใช้ตัว d พิมพ์เล็ก chatRoomId)
    let cleanMe = cleanEmail(myEmail);
    let cleanFriend = cleanEmail(friendEmail);
    if (cleanMe < cleanFriend) {
        chatRoomId = cleanMe + "_chat_" + cleanFriend;
    } else {
        chatRoomId = cleanFriend + "_chat_" + cleanMe;
    }

    // เปิดเอฟเฟกต์หน้าจอสไลด์ข้ามไปหน้าแอปพลิเคชัน
    document.getElementById('page1').style.transform = 'translateX(-100%)';
    document.getElementById('page2').style.transform = 'translateX(0)';
    
    // หน่วงเวลารอ 0.4 วินาทีให้จอสไลด์เสร็จ แล้วเปิดฟังก์ชันทั้งหมดทันที เพื่อแก้ปัญหาหน้าจอแผนที่สีเทา
    setTimeout(() => {
        initMap();
        startLocationTracking();
        listenToChatAndLocation();
    }, 400);
}

// ฟังก์ชันกดย้อนกลับมาหน้าล็อกอินแรก
function goBack() {
    document.getElementById('page1').style.transform = 'translateX(0)';
    document.getElementById('page2').style.transform = 'translateX(100%)';
}

// 3. ฟังก์ชันสร้างโครงแผนที่เมือง
function initMap() {
    if (!map) {
        // ตั้งค่าจุดศูนย์กลางมุมกล้องเริ่มต้นที่กรุงเทพฯ (ละติจูด 13.7563, ลองจิจูด 100.5018)
        map = L.map('map').setView([13.7563, 100.5018], 15);
        
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; OpenStreetMap'
        }).addTo(map);
    }
    // บังคับสั่งให้ Leaflet คำนวณขอบเขตกรอบใหม่ทันที ป้องกันแอปค้างหน้าสีเทาว่างเปล่า
    setTimeout(() => {
        map.invalidateSize();
    }, 100);
}

// 4. 🛰️ ฟังก์ชันจับพิกัด GPS จริงบนเครื่อง และยิงแชร์พิกัดขึ้นคลาวด์ตามก้าวเดินแบบเรียลไทม์
function startLocationTracking() {
    if (navigator.geolocation) {
        
        // ใช้ watchPosition เพื่อสั่งให้มือถือดักจับค่าใหม่รัว ๆ ทุกครั้งที่มีการเดินเคลื่อนที่จริง
        navigator.geolocation.watchPosition(function(position) {
            let lat = position.coords.latitude;
            let lng = position.coords.longitude;

            document.getElementById("gps-display").innerHTML = `⚡ เรียลไทม์ (${myEmail}): Lat ${lat.toFixed(5)}, Lng ${lng.toFixed(5)}`;
            map.panTo([lat, lng]);

            // บันทึกส่งพิกัดสด ๆ ของเราขึ้นไปเก็บบนคลาวด์ Firebase เพื่อให้เครื่องของเพื่อนดึงไปแสดงผล
            database.ref('locations/' + cleanEmail(myEmail)).set({
                email: myEmail, lat: lat, lng: lng, lastSeen: Date.now()
            });

        }, function(error) {
            // 💡 โหมดแก้ทาง: หากรันบนคอมตั้งโต๊ะหรือไม่ได้เปิดแชร์ GPS บนเบราว์เซอร์ 
            // ระบบจะดึงพิกัดสนามกีฬาแห่งชาติมาปักหมุดจำลองพรีเซนต์ให้ทันทีโดยแอปไม่ค้างรอ
            let mockLat = 13.7462; 
            let mockLng = 100.5284;
            
            // ขยับหมุดจำลองของแต่ละฝั่งให้เยื้องหากันเล็กน้อย จะได้เห็นหมุดเพื่อนยืนอยู่ใกล้ๆ กันในสนาม
            if (myEmail.includes("2") || myEmail.includes("bbb")) {
                mockLat += 0.0008; mockLng += 0.0008;
            }

            document.getElementById("gps-display").innerHTML = `⚠️ โหมดจำลอง (GPS ถูกบล็อก): Lat ${mockLat.toFixed(4)}, Lng ${mockLng.toFixed(4)}`;
            map.panTo([mockLat, mockLng]);

            database.ref('locations/' + cleanEmail(myEmail)).set({
                email: myEmail, lat: mockLat, lng: mockLng, lastSeen: Date.now()
            });
        }, { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 });

    } else {
        document.getElementById("gps-display").innerHTML = "❌ อุปกรณ์ของคุณไม่รองรับระบบพิกัด GPS";
    }
}

// 5. คอยเงี่ยหูฟังข้อความแชทใหม่ และดึงหมุดของเพื่อนที่ออนไลน์ไหลมาจากคลาวด์แบบเรียลไทม์
function listenToChatAndLocation() {
    let chatStream = document.getElementById('chat-stream');
    chatStream.innerHTML = ""; // เคลียร์ล้างหน้าจอเก่า

    // ก) ดึงพิกัดของเพื่อนข้ามเครื่องมาปักหมุดในแผนที่ของเรา
    database.ref('locations/' + cleanEmail(friendEmail)).on('value', function(snapshot) {
        let friendData = snapshot.val();
        if (friendData) {
            if (markers['friend']) {
                markers['friend'].setLatLng([friendData.lat, friendData.lng]);
            } else {
                markers['friend'] = L.marker([friendData.lat, friendData.lng]).addTo(map)
                    .bindPopup(`<b>เพื่อนของคุณ (${friendEmail})</b>`);
            }
        }
    });

    // ข) ดึงพิกัดพัสดุของตัวเราเองมาปักหมุดด้วย
    database.ref('locations/' + cleanEmail(myEmail)).on('value', function(snapshot) {
        let myData = snapshot.val();
        if (myData) {
            if (markers['me']) {
                markers['me'].setLatLng([myData.lat, myData.lng]);
            } else {
                markers['me'] = L.marker([myData.lat, myData.lng]).addTo(map)
                    .bindPopup(`<b>คุณ (${myEmail})</b>`).openPopup();
            }
        }
    });

    // ค) ระบบดักฟังข้อความแชทสดในห้องคุย (ใช้ดรอปดาวน์ตัว d พิมพ์เล็ก chatRoomId ตรงล็อกสมบูรณ์)
    database.ref('chats/' + chatRoomId).limitToLast(30).on('child_added', function(snapshot) {
        let msgData = snapshot.val();
        appendMessage(msgData.senderEmail, msgData.text, msgData.senderEmail === myEmail);
    });
}

// 6. ฟังก์ชันเมื่อกดส่งข้อความแชทจริงส่งพุ่งตรงขึ้นคลาวด์หลังบ้าน
function sendMessage() {
    let input = document.getElementById('message-text');
    let message = input.value.trim();
    
    // ตรวจสอบเช็กเงื่อนไขช่องไฟและการสะกดคำว่า chatRoomId ให้แมตช์กันเรียบร้อย ขจัดปัญหาบอร์ดพัง
    if (message !== "" && chatRoomId !== "") {
        
        database.ref('chats/' + chatRoomId).push({
            senderEmail: myEmail,
            text: message,
            timestamp: Date.now()
        });
        
        input.value = ""; // ส่งเสร็จเรียบร้อยเคลียร์ช่องพิมพ์ให้ว่างเปล่า
    }
}

// 7. ฟังก์ชันช่วยจัดวาดกล่องออเดอร์แชทลงสู่หน้าจอมือถือ
function appendMessage(sender, text, isMe) {
    let chatStream = document.getElementById('chat-stream');
    let newMsg = document.createElement('div');
    newMsg.classList.add('msg');
    
    if (isMe) {
        newMsg.classList.add('me');
        newMsg.innerText = text;
    } else {
        newMsg.innerHTML = `<small style="color:var(--primary); display:block; font-size:0.7rem; margin-bottom:2px;">${sender}</small> ${text}`;
    }
    
    chatStream.appendChild(newMsg);
    chatStream.scrollTop = chatStream.scrollHeight; // เลื่อนหน้าต่างลงล่างสุดโดยอัตโนมัติ
}
