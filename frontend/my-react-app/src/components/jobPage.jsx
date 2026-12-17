import { useEffect, useState, useRef, useCallback } from 'react';
import axiosInstance from '../axiosInstance';
import { fetchJobs } from '../services/jobServices';
import JobCard from './JobCard';
import JobDetailsModal from './JobDetailsModal';
import JobFilterSort from './JobFilterSort';
import './styles/JobsPage.css';

const JobsPage = () => {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedJob, setSelectedJob] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalJobs, setTotalJobs] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');

  const observerTarget = useRef(null);
  const loadingRef = useRef(false);

  const pageSize = 12;

  const [filters, setFilters] = useState({
    q: '',
    location: '',
    source: '',
    skills: '',
    only_bookmarked: false,
    only_applied: false,
  });

  const [sort, setSort] = useState({
    sort_by: 'recent',
    sort_order: 'desc',
  });

  const loadJobs = useCallback(
    async (page = 1, append = false) => {
      if (loadingRef.current) return;

      loadingRef.current = true;
      setLoading(true);
      setError('');

      try {
        const data = await fetchJobs({
          q: filters.q,
          location: filters.location,
          source: filters.source,
          skills: filters.skills,
          only_bookmarked: filters.only_bookmarked ? 'true' : 'false',
          only_applied: filters.only_applied ? 'true' : 'false',
          sort_by: sort.sort_by,
          sort_order: sort.sort_order,
          page,
          page_size: pageSize,
        });

        setTotalJobs(data.total_jobs || 0);
        setTotalPages(data.total_pages || 0);

        setJobs((prevJobs) =>
          append ? [...prevJobs, ...(data.jobs || [])] : data.jobs || []
        );

        setCurrentPage(page);
      } catch (err) {
        console.error('Error loading jobs:', err);
        setError('Failed to load jobs.');
      } finally {
        loadingRef.current = false;
        setLoading(false);
      }
    },
    [filters, sort]
  );

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadJobs(1, false);
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadJobs]);

  useEffect(() => {
    const observerElement = observerTarget.current;

    const observer = new IntersectionObserver(
      (entries) => {
        const firstEntry = entries[0];

        if (
          firstEntry.isIntersecting &&
          !loading &&
          currentPage < totalPages
        ) {
          loadJobs(currentPage + 1, true);
        }
      },
      { threshold: 0.5 }
    );

    if (observerElement) {
      observer.observe(observerElement);
    }

    return () => {
      if (observerElement) {
        observer.unobserve(observerElement);
      }
    };
  }, [currentPage, totalPages, loading, loadJobs]);

  const handleBookmark = async (job) => {
    setActionError('');
    try {
      const response = await axiosInstance.post('/jobs/bookmark/', {
        job_id: job.id || job.external_id,
        job_data: job,
      });

      if (response.data.success) {
        const updatedBookmark = response.data.is_bookmarked;

        setJobs((prevJobs) =>
          prevJobs.map((j) =>
            (j.id || j.external_id) ===
            (job.id || job.external_id)
              ? { ...j, is_bookmarked: updatedBookmark }
              : j
          )
        );

        setSelectedJob((prev) =>
          prev
            ? { ...prev, is_bookmarked: updatedBookmark }
            : null
        );
        return true;
      }
      setActionError(response.data.detail || 'Could not update this bookmark. Please try again.');
      return false;
    } catch (err) {
      setActionError(err.response?.data?.detail || 'Could not update this bookmark. Please try again.');
      return false;
    }
  };

  const handleApply = async (job, notes = '') => {
    setActionError('');
    try {
      const response = await axiosInstance.post('/jobs/apply/', {
        job_id: job.id || job.external_id,
        job_data: job,
        notes,
      });

      if (response.data.success) {
        setJobs((prevJobs) =>
          prevJobs.map((j) =>
            (j.id || j.external_id) ===
            (job.id || job.external_id)
              ? { ...j, is_applied: true }
              : j
          )
        );

        setSelectedJob((prev) =>
          prev
            ? { ...prev, is_applied: true }
            : null
        );

        setModalOpen(false);
        return true;
      }
      setActionError(response.data.detail || 'Could not save this application. Please try again.');
      return false;
    } catch (err) {
      setActionError(err.response?.data?.detail || 'Could not save this application. Please try again.');
      return false;
    }
  };

  return (
    <div className="jobs-page-container">
      <div className="jobs-page-header">
        <h1>Job Opportunities</h1>
        <p>Explore remote job listings and apply to your dream positions</p>
      </div>

      <JobFilterSort
        onFilterChange={setFilters}
        onSortChange={setSort}
        totalJobs={totalJobs}
        currentFilters={filters}
      />

      {error && (
        <div className="error-message">
          {error}
        </div>
      )}
      {actionError && (
        <div className="error-message" role="alert">
          {actionError}
        </div>
      )}

      <div className="jobs-grid-container">
        {loading && jobs.length === 0 ? (
          <div className="loading-message">
            Loading jobs...
          </div>
        ) : jobs.length === 0 ? (
          <div className="no-jobs-message">
            <p>No jobs found.</p>
          </div>
        ) : (
          <>
            <div className="jobs-grid">
              {jobs.map((job, index) => (
                <JobCard
                  key={`${job.id || job.external_id}-${index}`}
                  job={job}
                  onBookmark={handleBookmark}
                  onApply={handleApply}
                  onViewDetails={(job) => {
                    setActionError('');
                    setSelectedJob(job);
                    setModalOpen(true);
                  }}
                  isBookmarked={job.is_bookmarked}
                  isApplied={job.is_applied}
                />
              ))}
            </div>

            <div
              ref={observerTarget}
              className="infinite-scroll-observer"
            >
              {loading && currentPage < totalPages && (
                <p>Loading more jobs...</p>
              )}
            </div>
          </>
        )}
      </div>

      <JobDetailsModal
        job={selectedJob}
        isOpen={modalOpen}
        error={actionError}
        onClose={() => {
          setModalOpen(false);
          setSelectedJob(null);
          setActionError('');
        }}
        onBookmark={handleBookmark}
        onApply={handleApply}
        isBookmarked={selectedJob?.is_bookmarked || false}
        isApplied={selectedJob?.is_applied || false}
      />
    </div>
  );
};

export default JobsPage;