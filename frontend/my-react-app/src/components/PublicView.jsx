import { useContext } from 'react'
import { Link } from 'react-router-dom'
import { AuthContext } from '../AuthProvider'

const workflows = [
  {
    number: '01',
    title: 'Build a sharper profile',
    description: 'Bring your resume into one place and turn your experience into a stronger story.',
    to: '/resume',
    link: 'Open resume studio',
  },
  {
    number: '02',
    title: 'Find your next role',
    description: 'Explore opportunities, save promising roles, and keep applications moving.',
    to: '/jobs',
    link: 'Explore opportunities',
  },
  {
    number: '03',
    title: 'Prepare with purpose',
    description: 'Get tailored coaching for applications, interviews, and your next career move.',
    to: '/ai-features',
    link: 'Meet your AI career coach',
  },
]

const PublicView = () => {
  const { isLoggedIn } = useContext(AuthContext)

  return (
    <div className="public-page">
      <section className="hero-section">
        <div className="hero-copy">
          <div className="hero-eyebrow"><span className="status-pulse" /> YOUR NEXT CHAPTER STARTS HERE</div>
          <h1>Make your next move <span>impossible to ignore.</span></h1>
          <p>
            A calmer, smarter space to shape your story, discover the right roles, and show up ready for every opportunity.
          </p>
          <div className="hero-actions">
            <Link to={isLoggedIn ? '/dashboard' : '/signup'} className="btn btn-primary hero-primary">
              {isLoggedIn ? 'Open my workspace' : 'Build my workspace'} <span aria-hidden="true">↗</span>
            </Link>
            <Link to={isLoggedIn ? '/jobs' : '/login'} className="hero-secondary">
              {isLoggedIn ? 'Explore opportunities' : 'I already have an account'} <span aria-hidden="true">→</span>
            </Link>
          </div>
          <div className="hero-caption">
            <span className="caption-mark">✳</span>
            Your job search, thoughtfully organized.
          </div>
        </div>

        <div className="hero-art" aria-label="A preview of your application workspace">
          <div className="hero-orbit orbit-one" />
          <div className="hero-orbit orbit-two" />
          <div className="workspace-preview">
            <div className="preview-topline">
              <span className="preview-dots"><i /><i /><i /></span>
              <span>CAREER WORKSPACE</span>
              <span className="preview-live">PREVIEW</span>
            </div>
            <div className="preview-heading">
              <div>
                <span className="preview-kicker">YOUR NEXT CHAPTER</span>
                <h2>Make room for<br />better opportunities.</h2>
              </div>
              <div className="preview-asterisk">✳</div>
            </div>
            <div className="preview-progress">
              <div className="preview-progress-label"><span>Application journey</span><span>Stay in motion</span></div>
              <div className="preview-track"><span /></div>
            </div>
            <div className="preview-cards">
              <div className="preview-card resume-card">
                <span className="preview-card-icon">✳</span>
                <span>RESUME STUDIO</span>
                <strong>Tell your story<br />with confidence.</strong>
                <span className="preview-arrow">↗</span>
              </div>
              <div className="preview-card roles-card">
                <span className="preview-card-icon">◎</span>
                <span>YOUR NEXT ROLE</span>
                <strong>Find work that<br />moves you forward.</strong>
                <span className="preview-arrow">↗</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="workflow-section">
        <div className="section-heading">
          <div>
            <span className="section-kicker">THE WHOLE JOURNEY, IN ONE PLACE</span>
            <h2>Make every move <span>count.</span></h2>
          </div>
          <p>Less juggling tabs. More time for the work that gets you noticed.</p>
        </div>
        <div className="workflow-grid">
          {workflows.map((item) => (
            <Link className="workflow-card" to={item.to} key={item.number}>
              <div className="workflow-card-top"><span>{item.number}</span><span className="workflow-arrow">↗</span></div>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
              <span className="workflow-link">{item.link} <span aria-hidden="true">→</span></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="closing-banner">
        <div>
          <span className="section-kicker">YOUR NEXT OPPORTUNITY IS OUT THERE</span>
          <h2>Show them what<br /><span>you bring to the table.</span></h2>
        </div>
        <Link to={isLoggedIn ? '/dashboard' : '/signup'} className="btn btn-primary">
          {isLoggedIn ? 'Go to my workspace' : 'Start your job search'} <span aria-hidden="true">↗</span>
        </Link>
      </section>
    </div>
  )
}

export default PublicView
