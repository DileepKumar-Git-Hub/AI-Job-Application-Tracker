import { useState, useEffect } from 'react';
import axiosInstance from '../axiosInstance';

const featureCards = [
  {
    id: 'resume',
    title: 'Resume Analyzer',
    subtitle: 'Get AI-driven feedback on your resume content and ATS readiness.',
  },
  {
    id: 'cover',
    title: 'Cover Letter Generator',
    subtitle: 'Create a tailored cover letter for any job posting.',
  },
  {
    id: 'interview',
    title: 'Interview Preparation',
    subtitle: 'Practice questions and answers for your next interview.',
  },
  {
    id: 'matching',
    title: 'AI Job Matching',
    subtitle: 'Match your skills to relevant jobs and roles.',
  },
  {
    id: 'ats',
    title: 'ATS Score Checker',
    subtitle: 'Evaluate your resume against a job description for ATS fit.',
  },
  {
    id: 'career',
    title: 'Career Guide',
    subtitle: 'Receive structured career advice for goals, growth, and next steps.',
  },
];

const AiFeatures = () => {
  const [activeFeature, setActiveFeature] = useState('resume');
  const [formState, setFormState] = useState({
    resumeText: '',
    jobTitle: '',
    company: '',
    targetRole: '',
    experience: '',
    skills: '',
    jobDescription: '',
  });
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [resumeMessage, setResumeMessage] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const loadResume = async () => {
      try {
        const response = await axiosInstance.get('/resumes/latest/');
        const resume = response.data;
        if (resume) {
          setFormState((prev) => ({
            ...prev,
            resumeText: resume.parsed_text || resume.summary || prev.resumeText,
            skills: Array.isArray(resume.skills) ? resume.skills.join(', ') : prev.skills,
            experience: resume.experience || resume.summary || prev.experience,
          }));
          setResumeMessage('Loaded your latest parsed resume data.');
        }
      } catch {
        setResumeMessage('No parsed resume available yet. Upload one to auto-fill the AI tools.');
      }
    };

    loadResume();
  }, []);

  const handleSelection = (featureId) => {
    setActiveFeature(featureId);
    setResult('');
    setError('');
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    const limits = {
      resumeText: 10000,
      jobTitle: 200,
      company: 200,
      targetRole: 200,
      experience: 5000,
      skills: 2000,
      jobDescription: 10000,
    };
    setFormState((prev) => ({
      ...prev,
      [name]: value.slice(0, limits[name] || 2000),
    }));
  };

  const buildPrompt = () => {
    const includeContext = (text) => (
      text.length > 5000
        ? `${text.slice(0, 5000)}\n[Remaining content omitted to fit the AI request.]`
        : text
    );
    const prompts = {
      resume: 'Audit this resume for clarity, impact, ATS readability, and recruiter appeal. Give the five highest-impact edits and rewrite one weak bullet if possible.',
      cover: 'Write a tailored, concise cover letter for this role. Use only evidence in the candidate details; do not invent achievements or qualifications.',
      interview: 'Create five role-specific interview questions and coach me on how to answer them using honest STAR examples based on my experience.',
      matching: 'Recommend realistic job titles and role types that fit this profile. Explain the strongest matches and any skill gaps to close.',
      ats: 'Compare this resume with the job description. Give a clearly labeled estimated keyword-alignment score (not a real ATS result), matched and missing terms, and specific honest edits.',
      career: 'Create a practical 30-day career action plan for this candidate, with prioritized next steps, role targets, and measurable weekly goals.',
    };
    const details = {
      resume: `Resume:\n${includeContext(formState.resumeText)}`,
      cover: `Role: ${formState.jobTitle}\nCompany: ${formState.company}\nSkills: ${includeContext(formState.skills)}\nResume and experience:\n${includeContext(formState.resumeText)}`,
      interview: `Target role: ${formState.targetRole}\nExperience: ${includeContext(formState.experience)}\nSkills: ${includeContext(formState.skills)}`,
      matching: `Skills and interests: ${includeContext(formState.skills)}\nCareer background and goals: ${includeContext(formState.experience)}`,
      ats: `Job description:\n${includeContext(formState.jobDescription)}\n\nResume:\n${includeContext(formState.resumeText)}`,
      career: `Target role: ${formState.targetRole}\nExperience: ${includeContext(formState.experience)}\nSkills: ${includeContext(formState.skills)}\nResume highlights: ${includeContext(formState.resumeText)}`,
    };
    return `${prompts[activeFeature]}\n\n${details[activeFeature]}`;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setResult('');
    setLoading(true);
    try {
      const response = await axiosInstance.post('/app/chatbot/', {
        message: buildPrompt(),
        history: [],
      });
      setResult(response.data.reply);
    } catch (requestError) {
      setError(
        requestError.response?.data?.detail ||
        requestError.response?.data?.reply ||
        'The AI service could not complete this request. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container my-5">
      <div className="card shadow-sm p-4">
        <div className="mb-4">
          <h2 className="mb-2">AI Career Toolkit</h2>
          <p className="text-muted">Choose a tool to improve your resume, cover letter, interview prep, job matching, or ATS score.</p>
          <p className="ai-privacy-note">
            Powered by Gemini 4 Hydrogen. Google offers a free API tier with usage limits; confirm your API key is on that tier.
            Text you submit here is sent to Google for processing and may be used to improve its products on the free tier.
          </p>
          {resumeMessage && <div className="alert alert-info py-2">{resumeMessage}</div>}
        </div>

        <div className="ai-feature-topbar mb-4">
          {featureCards.map((feature) => (
            <button
              key={feature.id}
              type="button"
              className={`ai-feature-tab ${activeFeature === feature.id ? 'active' : ''}`}
              onClick={() => handleSelection(feature.id)}
            >
              <div className="feature-label">{feature.title}</div>
              <div className="feature-subtitle">{feature.subtitle}</div>
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mb-4">
          {activeFeature === 'resume' && (
            <div className="mb-3">
              <label className="form-label">Paste your resume text</label>
              <textarea
                className="form-control"
                name="resumeText"
                rows="8"
                value={formState.resumeText}
                onChange={handleChange}
                placeholder="Start with your headline, experience, and skills..."
              />
            </div>
          )}

          {activeFeature === 'cover' && (
            <>
              <div className="row gy-3 mb-3">
                <div className="col-md-6">
                  <label className="form-label">Job title</label>
                  <input
                    className="form-control"
                    name="jobTitle"
                    value={formState.jobTitle}
                    onChange={handleChange}
                    placeholder="e.g. Product Marketing Manager"
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Company</label>
                  <input
                    className="form-control"
                    name="company"
                    value={formState.company}
                    onChange={handleChange}
                    placeholder="e.g. Acme Corp"
                  />
                </div>
              </div>
              <div className="mb-3">
                <label className="form-label">Resume summary or key strengths</label>
                <textarea
                  className="form-control"
                  name="resumeText"
                  rows="5"
                  value={formState.resumeText}
                  onChange={handleChange}
                  placeholder="Summarize your most relevant experience and skills..."
                />
              </div>
              <div className="mb-3">
                <label className="form-label">Top skills</label>
                <input
                  className="form-control"
                  name="skills"
                  value={formState.skills}
                  onChange={handleChange}
                  placeholder="e.g. React, communication, leadership"
                />
              </div>
            </>
          )}

          {activeFeature === 'interview' && (
            <> 
              <div className="mb-3">
                <label className="form-label">Target role</label>
                <input
                  className="form-control"
                  name="targetRole"
                  value={formState.targetRole}
                  onChange={handleChange}
                  placeholder="e.g. Frontend Engineer"
                />
              </div>
              <div className="mb-3">
                <label className="form-label">Experience summary</label>
                <textarea
                  className="form-control"
                  name="experience"
                  rows="4"
                  value={formState.experience}
                  onChange={handleChange}
                  placeholder="Describe your experience in the role or industry..."
                />
              </div>
              <div className="mb-3">
                <label className="form-label">Key skills</label>
                <input
                  className="form-control"
                  name="skills"
                  value={formState.skills}
                  onChange={handleChange}
                  placeholder="e.g. React, communication, project leadership"
                />
              </div>
            </>
          )}

          {activeFeature === 'matching' && (
            <>
              <div className="mb-3">
                <label className="form-label">Skills and interests</label>
                <textarea
                  className="form-control"
                  name="skills"
                  rows="4"
                  value={formState.skills}
                  onChange={handleChange}
                  placeholder="List your top skills, technologies, and job interests..."
                />
              </div>
              <div className="mb-3">
                <label className="form-label">Brief career summary</label>
                <textarea
                  className="form-control"
                  name="experience"
                  rows="4"
                  value={formState.experience}
                  onChange={handleChange}
                  placeholder="Describe your experience level and career goals..."
                />
              </div>
            </>
          )}

          {activeFeature === 'career' && (
            <>
              <div className="mb-3">
                <label className="form-label">Desired role</label>
                <input
                  className="form-control"
                  name="targetRole"
                  value={formState.targetRole}
                  onChange={handleChange}
                  placeholder="e.g. Senior Product Manager"
                />
              </div>
              <div className="mb-3">
                <label className="form-label">Your experience summary</label>
                <textarea
                  className="form-control"
                  name="experience"
                  rows="4"
                  value={formState.experience}
                  onChange={handleChange}
                  placeholder="Summarize your work experience and achievements..."
                />
              </div>
              <div className="mb-3">
                <label className="form-label">Key strengths and skills</label>
                <textarea
                  className="form-control"
                  name="skills"
                  rows="3"
                  value={formState.skills}
                  onChange={handleChange}
                  placeholder="List your strongest skills and tools..."
                />
              </div>
              <div className="mb-3">
                <label className="form-label">Resume summary or highlights</label>
                <textarea
                  className="form-control"
                  name="resumeText"
                  rows="3"
                  value={formState.resumeText}
                  onChange={handleChange}
                  placeholder="Paste a short resume highlight or summary..."
                />
              </div>
            </>
          )}

          {activeFeature === 'ats' && (
            <>
              <div className="mb-3">
                <label className="form-label">Job description</label>
                <textarea
                  className="form-control"
                  name="jobDescription"
                  rows="5"
                  value={formState.jobDescription}
                  onChange={handleChange}
                  placeholder="Paste the job description here..."
                />
              </div>
              <div className="mb-3">
                <label className="form-label">Resume text</label>
                <textarea
                  className="form-control"
                  name="resumeText"
                  rows="5"
                  value={formState.resumeText}
                  onChange={handleChange}
                  placeholder="Paste your resume content here..."
                />
              </div>
            </>
          )}

          <div className="d-flex gap-2">
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Generating...' : `Run ${featureCards.find((feature) => feature.id === activeFeature)?.title}`}
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary"
              disabled={loading}
              onClick={() => {
                setFormState({
                  resumeText: '',
                  jobTitle: '',
                  company: '',
                  targetRole: '',
                  experience: '',
                  skills: '',
                  jobDescription: '',
                });
                setResult('');
                setError('');
              }}
            >
              Clear
            </button>
          </div>
        </form>

        {error && <div className="alert alert-danger">{error}</div>}

        {result && (
          <div className="card bg-light p-3 ai-result-panel">
            <h5 className="mb-3">AI career insights</h5>
            <pre className="mb-0" style={{ whiteSpace: 'pre-wrap' }}>
              {result}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};

export default AiFeatures;
