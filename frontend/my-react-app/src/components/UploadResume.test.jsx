import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import axiosInstance from '../axiosInstance';
import UploadResume from './UploadResume';

vi.mock('../axiosInstance', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const renderUploadPage = () => render(
  <MemoryRouter>
    <UploadResume />
  </MemoryRouter>
);

describe('UploadResume', () => {
  beforeEach(() => {
    axiosInstance.get.mockResolvedValue({ data: null });
  });

  it('loads the latest extracted resume profile', async () => {
    axiosInstance.get.mockResolvedValue({
      data: {
        headline: 'Frontend engineer',
        skills: ['React', 'TypeScript'],
        experience: 'Built accessible web applications.',
      },
    });

    renderUploadPage();

    expect(await screen.findByRole('heading', { name: 'Frontend engineer' })).toBeInTheDocument();
    expect(screen.getByText('React')).toBeInTheDocument();
    expect(screen.getByText('Built accessible web applications.')).toBeInTheDocument();
    expect(axiosInstance.get).toHaveBeenCalledWith('/resumes/latest/');
  });

  it('uploads a PDF and displays the extracted profile returned by the API', async () => {
    const user = userEvent.setup();
    const file = new File(['%PDF-1.4 example'], 'alex-resume.pdf', { type: 'application/pdf' });
    axiosInstance.post.mockResolvedValue({
      data: {
        message: 'Resume uploaded successfully.',
        data: {
          headline: 'Full-stack developer',
          skills: ['Python', 'React'],
          experience: 'Delivered reliable web services.',
        },
      },
    });

    renderUploadPage();
    await user.type(screen.getByLabelText(/Name on this resume/i), 'Alex Morgan');
    await user.upload(screen.getByLabelText(/Drop your resume here/i), file);
    await user.click(screen.getByRole('button', { name: /Upload & analyze/i }));

    expect(await screen.findByText('Resume uploaded successfully.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Full-stack developer' })).toBeInTheDocument();
    expect(screen.getByText('Python')).toBeInTheDocument();
    expect(axiosInstance.post).toHaveBeenCalledTimes(1);

    const [url, formData] = axiosInstance.post.mock.calls[0];
    expect(url).toBe('/resumes/upload-resume/');
    expect(formData.get('name')).toBe('Alex Morgan');
    expect(formData.get('resume')).toBe(file);
  });

  it('shows the backend parser error and does not hide it behind a generic message', async () => {
    const user = userEvent.setup();
    const file = new File(['%PDF-1.4 example'], 'scanned-resume.pdf', { type: 'application/pdf' });
    axiosInstance.post.mockRejectedValue({
      response: {
        data: {
          resume: ['No selectable text was found. Scanned PDFs need OCR.'],
        },
      },
    });

    renderUploadPage();
    await user.upload(screen.getByLabelText(/Drop your resume here/i), file);
    await user.click(screen.getByRole('button', { name: /Upload & analyze/i }));

    expect(await screen.findByText('No selectable text was found. Scanned PDFs need OCR.')).toBeInTheDocument();
    await waitFor(() => expect(axiosInstance.post).toHaveBeenCalledTimes(1));
  });

  it('rejects unsupported file types before sending a request', async () => {
    const user = userEvent.setup({ applyAccept: false });
    const file = new File(['not a resume'], 'notes.txt', { type: 'text/plain' });

    renderUploadPage();
    await user.upload(screen.getByLabelText(/Drop your resume here/i), file);

    expect(screen.getByRole('status')).toHaveTextContent('Choose a PDF or DOCX file to continue.');
    expect(axiosInstance.post).not.toHaveBeenCalled();
  });

  it('rejects files larger than five megabytes before sending a request', async () => {
    const user = userEvent.setup();
    const file = new File(
      [new Uint8Array(5 * 1024 * 1024 + 1)],
      'oversized-resume.pdf',
      { type: 'application/pdf' }
    );

    renderUploadPage();
    await user.upload(screen.getByLabelText(/Drop your resume here/i), file);

    expect(screen.getByRole('status')).toHaveTextContent('larger than 5 MB');
    expect(axiosInstance.post).not.toHaveBeenCalled();
  });
});
