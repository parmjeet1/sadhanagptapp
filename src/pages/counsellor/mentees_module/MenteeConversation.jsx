import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, useLocation, useOutletContext } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { getRequest, postRequest } from '../../../services/api';

const MenteeConversation = () => {
  const navigate = useNavigate();
  const { id } = useParams();
  const location = useLocation();
  const { userDetails } = useOutletContext();
  const studentInfo = location.state?.student || { name: 'Student' };

  const [date, setDate] = useState(() => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notesList, setNotesList] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Editing state
  const [editingNoteId, setEditingNoteId] = useState(null);
  const editorRef = useRef(null);

  const fetchNotes = () => {
    setIsLoading(true);
    getRequest('/student-notes-list', { student_id: id, user_id: userDetails?.user_id }, (res) => {
      if (res.data?.status === 1 || res.data?.success) {
        setNotesList(res.data.data || []);
      }
      setIsLoading(false);
    });
  };

  useEffect(() => {
    if (userDetails?.user_id) fetchNotes();
  }, [userDetails?.user_id, id]);

  const handleFormat = (command) => {
    document.execCommand(command, false, null);
    if (editorRef.current) editorRef.current.focus();
  };

  const handleEditClick = (note) => {
    // Determine the ID field (it could be id or note_id depending on backend)
    const nid = note.id || note.note_id;
    setEditingNoteId(nid);

    // Set date safely converting from UTC to local
    if (note.meeting_date) {
      const d = new Date(note.meeting_date);
      if (!isNaN(d.getTime())) {
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        setDate(`${year}-${month}-${day}`);
      } else {
        setDate(String(note.meeting_date).split('T')[0]);
      }
    }

    if (editorRef.current) {
      editorRef.current.innerHTML = note.note_text || '';
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setEditingNoteId(null);
    const d = new Date();
    setDate(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
    if (editorRef.current) {
      editorRef.current.innerHTML = '';
    }
  };

  const handleDelete = (note) => {
    const nid = note.id || note.note_id;
    if (!window.confirm("Are you sure you want to delete this log?")) return;

    postRequest('/delete-note', { note_id: nid, user_id: userDetails.user_id }, (res) => {
      if (res.data?.status === 1 || res.data?.success) {
        fetchNotes();
      } else {
        alert(res.data?.message || "Failed to delete note");
      }
    });
  };

  const handleSubmit = () => {
    const noteText = editorRef.current?.innerHTML || '';
    if (!noteText.trim() || noteText === '<br>') return;

    setIsSubmitting(true);

    if (editingNoteId) {
      postRequest('/edit-note', {
        note_id: editingNoteId,
        user_id: userDetails.user_id,
        note_text: noteText,
        meeting_date: date
      }, (res) => {
        setIsSubmitting(false);
        if (res.data?.status === 1 || res.data?.success) {
          handleCancelEdit();
          fetchNotes();
        } else {
          alert(res.data?.message || "Failed to update note");
        }
      });
    } else {
      postRequest('/add-note', {
        user_id: userDetails.user_id,
        student_id: id,
        note_text: noteText,
        meeting_date: date
      }, (res) => {
        setIsSubmitting(false);
        if (res.data?.status === 1 || res.data?.success) {
          handleCancelEdit();
          fetchNotes();
        } else {
          alert(res.data?.message || "Failed to save note");
        }
      });
    }
  };

  const formatDateLabel = (dateStr) => {
    if (!dateStr) return '';

    let y, m, d_day;
    const d = new Date(dateStr);

    // If it's a valid date, extract local time parts to counter UTC shift
    if (!isNaN(d.getTime())) {
      y = d.getFullYear();
      m = d.getMonth() + 1;
      d_day = d.getDate();
    } else {
      // Fallback for raw strings
      const datePart = String(dateStr).split('T')[0];
      if (!datePart.includes('-')) return dateStr;
      const parts = datePart.split('-');
      y = parseInt(parts[0], 10);
      m = parseInt(parts[1], 10);
      d_day = parseInt(parts[2], 10);
    }

    const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    return `${d_day}-${months[m - 1]}-${y}`;
  };

  return (
    <div className="min-h-screen bg-background text-on-background pb-28 font-body-md">
      {/* Sticky Header */}
      <header className="sticky top-0 w-full z-50 bg-surface/80 backdrop-blur-md flex justify-between items-center px-6 py-3 border-b border-hairline">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="p-2 -ml-2 text-primary transition-opacity duration-200 hover:opacity-80">
            <span className="material-symbols-outlined">arrow_back</span>
          </button>
          <h1 className="font-headline-md text-tertiary text-xl">Conversation Logs</h1>
        </div>
        <div className="w-9 h-9" />
      </header>

      <main className="px-6 pt-6 flex flex-col gap-8 max-w-2xl mx-auto">

        {/* Mentee Info Card */}
        <section className="flex items-center gap-4 p-4 bg-surface-container-lowest border border-hairline rounded-2xl golden-glow">
          <div className="w-12 h-12 rounded-full bg-primary-container/20 border-2 border-primary-fixed flex items-center justify-center text-primary font-headline-md text-lg overflow-hidden">
            {studentInfo.name.charAt(0)}
          </div>
          <div className="flex flex-col">
            <span className="font-headline-md text-on-surface leading-tight text-lg">{studentInfo.name}</span>
            <span className="font-label-sm text-on-surface-variant opacity-70">Log a new discussion</span>
          </div>
        </section>

        {/* Editor Block */}
        <section className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <label className="font-label-md text-xs uppercase tracking-widest text-on-surface-variant ml-1">Meeting Date</label>
            {editingNoteId && (
              <button onClick={handleCancelEdit} className="text-xs font-semibold text-error mr-1">Cancel Edit</button>
            )}
          </div>

          {/* Date Input */}
          <div className="bg-surface-container-low border border-hairline rounded-xl px-4 py-3">
            <div className="flex items-center gap-2 text-outline">
              <span className="material-symbols-outlined text-[18px]">calendar_today</span>
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                className="bg-transparent border-none focus:ring-0 outline-none text-sm font-semibold text-on-surface w-full p-0"
              />
            </div>
          </div>

          {/* Rich Text Editor Container */}
          <div className="bg-surface-container-lowest border border-hairline rounded-2xl golden-glow overflow-hidden flex flex-col focus-within:ring-2 focus-within:ring-primary/40 transition-all">
            {/* Toolbar */}
            <div className="flex items-center gap-1 px-4 py-2 bg-surface-container-low border-b border-hairline">
              <button onClick={() => handleFormat('bold')} className="p-1.5 rounded hover:bg-surface-container-high text-on-surface-variant transition-colors">
                <span className="material-symbols-outlined text-[20px]">format_bold</span>
              </button>
              <button onClick={() => handleFormat('italic')} className="p-1.5 rounded hover:bg-surface-container-high text-on-surface-variant transition-colors">
                <span className="material-symbols-outlined text-[20px]">format_italic</span>
              </button>
              <button onClick={() => handleFormat('underline')} className="p-1.5 rounded hover:bg-surface-container-high text-on-surface-variant transition-colors">
                <span className="material-symbols-outlined text-[20px]">format_underlined</span>
              </button>
              <div className="w-px h-4 bg-hairline mx-1"></div>
              <button onClick={() => handleFormat('insertUnorderedList')} className="p-1.5 rounded hover:bg-surface-container-high text-on-surface-variant transition-colors">
                <span className="material-symbols-outlined text-[20px]">format_list_bulleted</span>
              </button>
            </div>

            {/* Editable Area */}
            <div
              ref={editorRef}
              contentEditable={true}
              className="w-full min-h-[160px] p-4 outline-none text-body-md text-on-surface prose prose-sm max-w-none custom-scrollbar"
              placeholder="Begin journaling the session details here..."
            />
          </div>

          {/* Save Action */}
          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="w-full gradient-primary text-white py-4 rounded-full font-label-md text-sm tracking-wide golden-glow transition-all active:scale-[0.98] disabled:opacity-60 flex justify-center items-center gap-2"
          >
            {isSubmitting ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <>
                <span className="material-symbols-outlined text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>save</span>
                {editingNoteId ? 'Update Log' : 'Save Log'}
              </>
            )}
          </button>
        </section>

        {/* Timeline Section */}
        <section className="flex flex-col gap-6">
          <div className="flex items-center justify-between">
            <h2 className="font-headline-md text-on-surface text-xl">Past Notes</h2>
            <div className="h-px flex-1 bg-hairline ml-4 opacity-50"></div>
          </div>

          {isLoading ? (
            <div className="flex justify-center py-10">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : notesList.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="w-16 h-16 rounded-full bg-surface-container flex items-center justify-center mb-4">
                <span className="material-symbols-outlined text-outline-variant text-[32px]">auto_stories</span>
              </div>
              <h3 className="font-headline-md text-on-surface-variant text-lg">No logs yet</h3>
              <p className="text-body-md text-outline px-8 mt-1">Start recording your spiritual guidance journey for this seeker.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {notesList.map((note) => (
                <div key={note.id || note.note_id} className="bg-surface-container-lowest border border-hairline rounded-2xl golden-glow p-5 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 p-3 opacity-0 group-hover:opacity-100 transition-opacity flex gap-2">
                    <button onClick={() => handleEditClick(note)} className="p-1 text-outline hover:text-primary">
                      <span className="material-symbols-outlined text-[18px]">edit</span>
                    </button>
                    <button onClick={() => handleDelete(note)} className="p-1 text-outline hover:text-error">
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                  </div>
                  <div className="inline-block px-3 py-1 bg-secondary-container border border-hairline rounded-full mb-3">
                    <span className="text-label-sm font-label-sm text-on-secondary-container">{formatDateLabel(note.meeting_date)}</span>
                  </div>
                  <div
                    className="text-body-md text-on-surface-variant leading-relaxed prose prose-sm max-w-none"
                    dangerouslySetInnerHTML={{ __html: note.note_text }}
                  />
                </div>
              ))}
            </div>
          )}
        </section>

      </main>
    </div>
  );
};

export default MenteeConversation;
