import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import axiosInstance from '../axiosInstance';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ACCEPTED_FILE_TYPES = '.pdf,.docx';

const getUploadError = (error) => {
  const data = error.response?.data;
  if (typeof data?.detail === 'string') return data.detail;

  const fieldError = data && Object.values(data)
    .flat()
    .find((message) => typeof message === 'string');
  if (fieldError) return fieldError;

  if (!error.response) return 'Could not reach the server. Check that the backend is running and try again.';
  return 'The upload could not be completed. Please check the file and try again.';
};

const UploadResume = () => {
  const fileInput = useRef(null);
  const [name, setName] = useState('');
  const [resume, setResume] = useState(null);
  const [parsedResume, setParsedResume] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('info');

  useEffect(() => {
    let active = true;
    axiosInstance.get('/resumes/latest/')
      .then(({ data }) => {
        if (active) setParsedResume(data);
      })
      .catch((error) => {
        if (active && error.response?.status !== 404) {
          setMessage(getUploadError(error));
          setMessageType('error');
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const chooseFile = (file) => {
    if (!file) return;
    if (!/\.(pdf|docx)$/i.test(file.name)) {
      setResume(null);
      if (fileInput.current) fileInput.current.value = '';
      setMessage('Choose a PDF or DOCX file to continue.');
      setMessageType('error');
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setResume(null);
      if (fileInput.current) fileInput.current.value = '';
      setMessage('This file is larger than 5 MB. Choose a smaller resume.');
      setMessageType('error');
      return;
    }

    setResume(file);
    setMessage('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!resume || loading) {
      if (!resume) {
        setMessage('Choose your PDF or DOCX resume first.');
        setMessageType('error');
      }
      return;
    }

    const formData = new FormData();
    formData.append('name', name.trim() || resume.name.replace(/\.[^/.]+$/, ''));
    formData.append('resume', resume);

    setLoading(true);
    setMessage('');
    try {
      const { data } = await axiosInstance.post('/resumes/upload-resume/', formData);
      const savedResume = data.data || data;
      setParsedResume(savedResume);
      setResume(null);
      setName('');
      if (fileInput.current) fileInput.current.value = '';
      setMessage(data.message || 'Resume uploaded and analyzed successfully.');
      setMessageType('success');
    } catch (error) {
      setMessage(getUploadError(error));
      setMessageType('error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="resume-page">
      <header className="resume-intro">
        <span className="cinema-kicker"><span className="status-pulse" /> YOUR CAREER, IN FOCUS</span>
        <h1>Put your experience <em>in motion.</em></h1>
        <p>Upload your resume once. We’ll pull out your skills, experience, and key details so your next move starts with a clearer picture.</p>
      </header>

      <div className="resume-layout">
        <form className="resume-upload-panel" onSubmit={handleSubmit}>
          <div className="resume-panel-heading">
            <div>
              <span className="resume-step">01 / YOUR STORY</span>
              <h2>Bring your resume</h2>
            </div>
            <span className="resume-shield" aria-label="Resume upload">✳</span>
          </div>

          <label className="resume-field-label" htmlFor="resume-owner">Name on this resume <span>Optional</span></label>
          <input
            id="resume-owner"
            className="resume-name-input"
            type="text"
            placeholder="e.g. Alex Morgan"
            maxLength={200}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />

          <label
            className={`resume-dropzone${dragging ? ' is-dragging' : ''}${resume ? ' has-file' : ''}`}
            htmlFor="resume-file"
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              chooseFile(event.dataTransfer.files[0]);
            }}
          >
            <input
              ref={fileInput}
              id="resume-file"
              type="file"
              accept={ACCEPTED_FILE_TYPES}
              onChange={(event) => chooseFile(event.target.files[0])}
            />
            <span className="resume-upload-icon" aria-hidden="true">{resume ? '✓' : '↑'}</span>
            <strong>{resume ? resume.name : 'Drop your resume here'}</strong>
            <span>{resume ? 'Ready to upload' : 'or browse files on your device'}</span>
            <small>PDF or DOCX <i /> Up to 5 MB</small>
          </label>

          {message && (
            <p className={`resume-feedback ${messageType}`} role="status" aria-live="polite">
              <span aria-hidden="true">{messageType === 'success' ? '✓' : messageType === 'error' ? '!' : 'i'}</span>
              {message}
            </p>
          )}

          <button className="resume-submit" type="submit" disabled={loading}>
            {loading ? <><span className="resume-spinner" /> Reading your resume…</> : <>Upload &amp; analyze <span aria-hidden="true">↗</span></>}
          </button>
          <p className="resume-privacy">Your backend extracts the resume text. Uploading does not call an AI provider; the career toolkit sends text to Gemini only when you request an AI response.</p>
        </form>

        <aside className="resume-side-panel">
          <div className="resume-side-glow" aria-hidden="true" />
          <span className="resume-step">02 / YOUR PROFILE</span>
          {parsedResume ? (
            <>
              <div className="resume-profile-title">
                <span className="resume-profile-mark">✳</span>
                <div>
                  <h2>{parsedResume.headline || parsedResume.name || 'Resume analyzed'}</h2>
                  <p>{parsedResume.name || 'Your latest resume'}</p>
                </div>
              </div>
              {parsedResume.summary && (
                <div className="resume-summary">
                  <span className="resume-data-label">PROFILE SNAPSHOT</span>
                  <p>{parsedResume.summary}</p>
                </div>
              )}
              {parsedResume.skills?.length > 0 && (
                <div className="resume-data-group">
                  <span className="resume-data-label">SKILLS FOUND</span>
                  <div className="resume-skill-list">
                    {parsedResume.skills.map((skill) => <span key={skill}>{skill}</span>)}
                  </div>
                </div>
              )}
              {parsedResume.experience && (
                <div className="resume-data-group">
                  <span className="resume-data-label">EXPERIENCE</span>
                  <p className="resume-data-copy">{parsedResume.experience}</p>
                </div>
              )}
              {parsedResume.education && (
                <div className="resume-data-group">
                  <span className="resume-data-label">EDUCATION</span>
                  <p className="resume-data-copy">{parsedResume.education}</p>
                </div>
              )}
              {parsedResume.contact_info && (
                <div className="resume-data-group">
                  <span className="resume-data-label">CONTACT</span>
                  <p className="resume-data-copy">{parsedResume.contact_info}</p>
                </div>
              )}
              <Link className="resume-tool-link" to="/ai-features">Continue to career toolkit <span aria-hidden="true">→</span></Link>
            </>
          ) : (
            <div className="resume-empty-state">
              <div className="resume-orbit" aria-hidden="true"><span>✳</span></div>
              <h2>Your next chapter<br />starts with your story.</h2>
              <p>Once uploaded, your resume insights will appear here — ready for your career toolkit.</p>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
};

export default UploadResume;
