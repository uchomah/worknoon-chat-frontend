import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import io from 'socket.io-client';

function Chat({ user, onLogout }) {
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [socket, setSocket] = useState(null);
  const messagesEndRef = useRef(null);

  // Initialize Socket.IO
  useEffect(() => {
    const newSocket = io('http://localhost:5000');
    setSocket(newSocket);
    
    // Join user's personal room
    newSocket.emit('join', user._id);
    
    // Listen for incoming messages
    newSocket.on('receive_message', (data) => {
      setMessages(prev => {
        // Check if message already exists (prevent duplicates)
        const exists = prev.some(msg => 
          msg.text === data.text && 
          msg.senderId === data.senderId &&
          Math.abs(new Date(msg.timestamp) - new Date(data.timestamp)) < 1000
        );
        if (exists) return prev;
        
        return [...prev, {
          senderId: data.senderId,
          text: data.text,
          timestamp: data.timestamp
        }];
      });
    });
    
    return () => newSocket.disconnect();
  }, [user._id]);

  // Fetch users list
  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const token = localStorage.getItem('token');
        const response = await axios.get('http://localhost:5000/api/users', {
          headers: { Authorization: `Bearer ${token}` }
        });
        setUsers(response.data);
      } catch (err) {
        console.error('Error fetching users:', err);
      }
    };
    fetchUsers();
  }, []);

  // Load chat history when user is selected
  const selectUser = async (selected) => {
    setSelectedUser(selected);
    
    if (socket) {
      socket.emit('get_history', {
        userId: user._id,
        otherUserId: selected._id
      });
      
      socket.once('chat_history', (history) => {
        setMessages(history);
      });
    }
  };

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Send message - shows immediately for sender
  const sendMessage = (e) => {
    e.preventDefault();
    if (inputMessage.trim() && socket && selectedUser) {
      // Create temporary message for sender's screen
      const tempMessage = {
        senderId: user._id,
        receiverId: selectedUser._id,
        text: inputMessage,
        timestamp: new Date()
      };
      
      // Add to sender's messages immediately
      setMessages(prev => [...prev, tempMessage]);
      
      // Send to server
      socket.emit('send_message', {
        senderId: user._id,
        receiverId: selectedUser._id,
        text: inputMessage
      });
      
      setInputMessage('');
    }
  };

  // Format timestamp
  const formatTime = (timestamp) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="d-flex flex-column vh-100">
      {/* Header */}
      <div className="bg-primary text-white p-3 d-flex justify-content-between align-items-center">
        <h2 className="m-0">Worknoon Chat</h2>
        <div>
          <span className="me-3">Welcome, {user.username}</span>
          <button className="btn btn-danger btn-sm" onClick={onLogout}>Logout</button>
        </div>
      </div>
      
      <div className="d-flex flex-grow-1 overflow-hidden">
        {/* Users Sidebar */}
        <div className="bg-light border-end" style={{ width: '280px' }}>
          <div className="p-3 border-bottom bg-white">
            <h5 className="m-0">Users</h5>
          </div>
          <div className="overflow-auto" style={{ height: 'calc(100vh - 60px)' }}>
            {users.map(u => (
              <div
                key={u._id}
                onClick={() => selectUser(u)}
                className={`p-3 border-bottom cursor-pointer ${selectedUser?._id === u._id ? 'bg-primary text-white' : 'hover-bg-light'}`}
                style={{ cursor: 'pointer' }}
              >
                <div className="fw-bold">{u.username}</div>
                <small className={selectedUser?._id === u._id ? 'text-white-50' : 'text-muted'}>
                  {u.email}
                </small>
              </div>
            ))}
            {users.length === 0 && (
              <div className="p-3 text-center text-muted">No other users found</div>
            )}
          </div>
        </div>
        
        {/* Chat Area */}
        <div className="flex-grow-1 d-flex flex-column">
          {selectedUser ? (
            <>
              <div className="bg-white p-3 border-bottom">
                <h5 className="m-0">Chat with {selectedUser.username}</h5>
              </div>
              
              <div className="flex-grow-1 overflow-auto p-3" style={{ backgroundColor: '#f8f9fa' }}>
                {messages.length === 0 && (
                  <div className="text-center text-muted mt-5">
                    No messages yet. Start a conversation!
                  </div>
                )}
                {messages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`d-flex mb-3 ${msg.senderId === user._id ? 'justify-content-end' : 'justify-content-start'}`}
                  >
                    <div
                      className={`p-3 rounded-3 shadow-sm ${msg.senderId === user._id ? 'bg-primary text-white' : 'bg-white'}`}
                      style={{ maxWidth: '300px' }}
                    >
                      <div>{msg.text}</div>
                      <small className={msg.senderId === user._id ? 'text-white-50' : 'text-muted'} style={{ fontSize: '11px' }}>
                        {formatTime(msg.timestamp)}
                      </small>
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>
              
              <form onSubmit={sendMessage} className="bg-white p-3 border-top">
                <div className="d-flex gap-2">
                  <input
                    type="text"
                    className="form-control"
                    value={inputMessage}
                    onChange={(e) => setInputMessage(e.target.value)}
                    placeholder="Type a message..."
                  />
                  <button type="submit" className="btn btn-primary px-4">Send</button>
                </div>
              </form>
            </>
          ) : (
            <div className="d-flex align-items-center justify-content-center h-100 text-muted">
              Select a user to start chatting
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Chat;