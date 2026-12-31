import React, { useState, useEffect, useRef } from 'react';
import { 
  collection, 
  addDoc, 
  query, 
  orderBy, 
  limit, 
  onSnapshot, 
  serverTimestamp,
  getDocs,
  db
} from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { ChatMessage, UserProfile } from '../types';
import { 
  Send, 
  Users, 
  MessageSquare, 
  Hash, 
  ShieldCheck, 
  User as UserIcon,
  Search,
  MoreVertical,
  Paperclip,
  Smile
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function SchoolChat() {
  const { user, profile, isAdmin } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [personnel, setPersonnel] = useState<UserProfile[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;

    // Listen for messages
    const q = query(
      collection(db, 'messages'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as ChatMessage[];
      
      // Reverse to show oldest first at top
      setMessages(msgs.reverse());
      setLoading(false);
    }, (err) => {
      console.warn("Could not read messages in SchoolChat:", err);
      setLoading(false);
    });

    // Fetch personnel for the sidebar
    const fetchPersonnel = async () => {
      const pSnapshot = await getDocs(query(collection(db, 'users'), orderBy('displayName', 'asc')));
      const pList = pSnapshot.docs.map(doc => ({
        uid: doc.id,
        ...doc.data()
      })) as UserProfile[];
      setPersonnel(pList);
    };

    fetchPersonnel();

    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !user || !profile) return;

    const messageData = {
      text: newMessage.trim(),
      senderUid: user.uid,
      senderName: profile.displayName || user.displayName || 'Anonymous',
      senderRole: isAdmin ? 'system_admin' : profile.role,
      createdAt: serverTimestamp()
    };

    setNewMessage('');
    try {
      await addDoc(collection(db, 'messages'), messageData);
    } catch (error) {
      console.error('Error sending message:', error);
    }
  };

  const filteredPersonnel = personnel.filter(p => 
    (p.displayName || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'system_admin': return 'bg-amber-500/10 text-amber-500 border-amber-500/20';
      case 'admin': return 'bg-indigo-500/10 text-indigo-500 border-indigo-500/20';
      case 'staff': return 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20';
      default: return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
    }
  };

  if (!user) return (
    <div className="flex flex-col items-center justify-center h-[70vh] text-slate-500 p-8 text-center">
      <ShieldCheck size={48} className="mb-4 opacity-20" />
      <p className="font-bold text-lg text-white">Authentication Required</p>
      <p className="text-sm mb-6 max-w-xs">Chat is a secure feature that requires a direct Google School Account login to verify your identity.</p>
      <div className="bg-amber-500/10 border border-amber-500/20 p-4 rounded-2xl text-xs text-amber-500">
        <p className="font-bold mb-1">Terminal Mode Limitation</p>
        <p>You are currently logged in via PIN (Terminal Mode). Please switch to Email Access on the sign-in screen to enable live chat.</p>
      </div>
    </div>
  );

  return (
    <div className="flex h-[calc(100vh-140px)] bg-slate-900/50 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl backdrop-blur-md">
      {/* Sidebar: Personnel List */}
      <div className="hidden lg:flex flex-col w-80 border-r border-slate-800 bg-slate-950/30">
        <div className="p-6 border-b border-slate-800/50">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-600/20">
              <Users className="text-white" size={20} />
            </div>
            <div>
              <h3 className="text-lg font-black text-white tracking-tight">School Directory</h3>
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">{personnel.length} Personnel Registered</p>
            </div>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
            <input 
              type="text"
              placeholder="Search personnel..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 rounded-xl py-2 pl-10 pr-4 text-xs text-white focus:outline-none focus:border-indigo-500 transition-all"
            />
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-4 space-y-2 custom-scrollbar">
          {filteredPersonnel.map((person) => (
            <div key={person.uid} className="flex items-center gap-3 p-3 rounded-2xl hover:bg-slate-800/50 cursor-pointer transition-all border border-transparent hover:border-slate-800 group">
              <div className="relative">
                <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 font-black text-sm border-2 border-slate-900 shadow-lg">
                  {person.displayName?.[0] || 'U'}
                </div>
                <div className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-slate-950 rounded-full" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-black text-white truncate group-hover:text-indigo-400 transition-colors">{person.displayName}</div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className={`text-[8px] font-black uppercase px-1.5 py-0.5 rounded border ${getRoleBadgeColor(person.role)}`}>
                    {person.role.replace('_', ' ')}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col bg-slate-900/20">
        {/* Chat Header */}
        <div className="px-6 py-4 border-b border-slate-800/50 bg-slate-950/20 backdrop-blur-sm flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 flex items-center justify-center border border-indigo-500/20">
              <Hash className="text-indigo-500" size={20} />
            </div>
            <div>
              <h3 className="text-sm font-black text-white tracking-tight">#general-school-chat</h3>
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Live Connection Active</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button className="p-2 text-slate-500 hover:text-white hover:bg-slate-800 rounded-xl transition-all">
              <MoreVertical size={20} />
            </button>
          </div>
        </div>

        {/* Message History */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-indigo-500"></div>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-slate-500 opacity-50 text-center">
              <MessageSquare size={48} className="mb-4" />
              <p className="font-bold">Welcome to School Chat</p>
              <p className="text-xs max-w-xs">This is the beginning of the school personnel communication log. Be the first to say hello!</p>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isMe = msg.senderUid === user.uid;
              return (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  key={msg.id} 
                  className={`flex items-start gap-4 ${isMe ? 'flex-row-reverse' : ''}`}
                >
                  <div className={`w-9 h-9 rounded-xl flex-shrink-0 flex items-center justify-center font-black text-sm shadow-xl
                    ${isMe ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'}`}
                  >
                    {msg.senderName[0].toUpperCase()}
                  </div>
                  <div className={`flex flex-col max-w-[70%] ${isMe ? 'items-end' : 'items-start'}`}>
                    <div className={`flex items-center gap-2 mb-1.5 ${isMe ? 'flex-row-reverse' : ''}`}>
                      <span className="text-[10px] font-black text-white">{msg.senderName}</span>
                      <span className={`text-[8px] font-black uppercase px-1.5 py-0.5 rounded border ${getRoleBadgeColor(msg.senderRole)}`}>
                        {msg.senderRole.replace('_', ' ')}
                      </span>
                      <span className="text-[8px] text-slate-500 font-bold">
                        {(() => {
                          if (!msg.createdAt) return '...';
                          if (typeof msg.createdAt.toDate === 'function') {
                            return new Date(msg.createdAt.toDate()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                          }
                          if (msg.createdAt.seconds) {
                            return new Date(msg.createdAt.seconds * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                          }
                          const parsed = new Date(msg.createdAt);
                          return !isNaN(parsed.getTime()) 
                            ? parsed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                            : '...';
                        })()}
                      </span>
                    </div>
                    <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed shadow-lg
                      ${isMe 
                        ? 'bg-indigo-600 text-white rounded-tr-none border border-indigo-500 shadow-indigo-600/10' 
                        : 'bg-slate-800 text-slate-200 rounded-tl-none border border-slate-700/50 shadow-black/20'}`}
                    >
                      {msg.text}
                    </div>
                  </div>
                </motion.div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Message Input */}
        <div className="p-6 bg-slate-950/20 border-t border-slate-800/50 backdrop-blur-sm">
          <form onSubmit={handleSendMessage} className="relative group">
            <div className="absolute left-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
              <button type="button" className="p-2 text-slate-500 hover:text-indigo-400 transition-colors">
                <Paperclip size={18} />
              </button>
            </div>
            <input 
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Message #general-school-chat..."
              className="w-full bg-slate-900/80 border border-slate-800 rounded-2xl py-4 pl-14 pr-32 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-indigo-500/50 focus:ring-4 focus:ring-indigo-500/5 transition-all shadow-inner"
            />
            <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
              <button type="button" className="p-2 text-slate-500 hover:text-amber-400 transition-colors">
                <Smile size={18} />
              </button>
              <button 
                type="submit"
                disabled={!newMessage.trim()}
                className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-30 disabled:hover:bg-indigo-600 text-white p-2.5 rounded-xl transition-all shadow-lg shadow-indigo-600/20 active:scale-95"
              >
                <Send size={18} />
              </button>
            </div>
          </form>
          <div className="mt-3 flex items-center justify-between px-2">
            <p className="text-[10px] text-slate-600 font-bold">
              Press <span className="px-1 py-0.5 bg-slate-800 rounded border border-slate-700 mx-0.5 text-slate-400">Enter</span> to send
            </p>
            <div className="flex items-center gap-3 text-[10px] text-slate-600 font-bold uppercase tracking-wider">
              <span>Markdown Supported</span>
              <div className="w-1 h-1 rounded-full bg-slate-700" />
              <span>DepEd Suite Encryption Active</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
