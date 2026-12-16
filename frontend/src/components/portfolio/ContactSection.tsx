import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Github,
  Linkedin,
  Loader2,
  Mail,
  MapPin,
  Send,
  Twitter,
} from 'lucide-react';
import { getApiErrorMessage } from '../../lib/api';
import { submitContactMessage } from '../../lib/contactApi';
import type { SiteSettings } from '../../lib/settingsApi';
import './ContactSection.css';

interface ContactSectionProps {
  settings: SiteSettings | null;
}

interface FormState {
  name: string;
  email: string;
  subject: string;
  message: string;
}

const INITIAL_FORM: FormState = {
  name: '',
  email: '',
  subject: '',
  message: '',
};

export function ContactSection({ settings }: ContactSectionProps) {
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const contactEmail =
    settings?.is_configured && settings.email ? settings.email : 'rotnen10@gmail.com';

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (form.name.trim().length < 2) {
      setErrorMessage('Please enter your name (at least 2 characters).');
      return;
    }
    if (form.subject.trim().length < 3) {
      setErrorMessage('Please enter a subject (at least 3 characters).');
      return;
    }
    if (form.message.trim().length < 10) {
      setErrorMessage('Please enter a message of at least 10 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await submitContactMessage({
        name: form.name.trim(),
        email: form.email.trim(),
        subject: form.subject.trim(),
        message: form.message.trim(),
      });
      setSuccessMessage(response.detail || 'Your message has been sent successfully.');
      setForm(INITIAL_FORM);
    } catch (err) {
      setErrorMessage(
        getApiErrorMessage(err, 'Failed to send message. Please try again shortly.'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="contact" className="portfolio-section">
      <div className="section-inner">
        <div className="section-header">
          <div>
            <span className="section-eyebrow">
              <Mail size={13} />
              <span>Contact</span>
            </span>
            <h2 className="section-title">Let&apos;s Build Something Secure</h2>
            <p className="section-subtitle">
              Have a backend role, security project, or collaboration in mind? Send a message
              directly below.
            </p>
          </div>
        </div>

        <div className="contact-layout">
          <div className="contact-info-card">
            <h3 className="contact-info-heading">Direct Channels</h3>
            <p className="contact-info-copy">
              I respond promptly to backend engineering opportunities, consulting inquiries, and
              open-source collaborations.
            </p>

            <div className="contact-details-list">
              <a href={`mailto:${contactEmail}`} className="contact-detail-row">
                <span className="contact-detail-icon">
                  <Mail size={16} />
                </span>
                <div>
                  <span className="contact-detail-label">Email</span>
                  <span className="contact-detail-value">{contactEmail}</span>
                </div>
              </a>

              {settings?.location && (
                <div className="contact-detail-row">
                  <span className="contact-detail-icon">
                    <MapPin size={16} />
                  </span>
                  <div>
                    <span className="contact-detail-label">Location</span>
                    <span className="contact-detail-value">{settings.location}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="contact-socials-block">
              <span className="contact-detail-label">Elsewhere</span>
              <div className="contact-social-links">
                {settings?.github_url && (
                  <a
                    href={settings.github_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="contact-social-pill"
                  >
                    <Github size={15} />
                    <span>GitHub</span>
                  </a>
                )}
                {settings?.linkedin_url && (
                  <a
                    href={settings.linkedin_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="contact-social-pill"
                  >
                    <Linkedin size={15} />
                    <span>LinkedIn</span>
                  </a>
                )}
                {settings?.twitter_url && (
                  <a
                    href={settings.twitter_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="contact-social-pill"
                  >
                    <Twitter size={15} />
                    <span>Twitter / X</span>
                  </a>
                )}
              </div>
            </div>
          </div>

          <form className="contact-form-card" onSubmit={handleSubmit} noValidate>
            <div className="contact-form-row">
              <div className="form-field">
                <label htmlFor="contact-name" className="form-label">
                  Name
                </label>
                <input
                  id="contact-name"
                  type="text"
                  className="form-input"
                  placeholder="Your full name"
                  required
                  minLength={2}
                  maxLength={150}
                  value={form.name}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                  disabled={submitting}
                />
              </div>

              <div className="form-field">
                <label htmlFor="contact-email" className="form-label">
                  Email
                </label>
                <input
                  id="contact-email"
                  type="email"
                  className="form-input"
                  placeholder="you@example.com"
                  required
                  value={form.email}
                  onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                  disabled={submitting}
                />
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="contact-subject" className="form-label">
                Subject
              </label>
              <input
                id="contact-subject"
                type="text"
                className="form-input"
                placeholder="Project inquiry, role opportunity, etc."
                required
                minLength={3}
                maxLength={255}
                value={form.subject}
                onChange={(e) => setForm((prev) => ({ ...prev, subject: e.target.value }))}
                disabled={submitting}
              />
            </div>

            <div className="form-field">
              <label htmlFor="contact-message" className="form-label">
                Message
              </label>
              <textarea
                id="contact-message"
                className="form-input form-textarea"
                placeholder="Tell me about what you're building or how I can help..."
                required
                minLength={10}
                maxLength={5000}
                rows={5}
                value={form.message}
                onChange={(e) => setForm((prev) => ({ ...prev, message: e.target.value }))}
                disabled={submitting}
              />
            </div>

            {successMessage && (
              <div className="form-feedback form-feedback-success" role="status">
                <CheckCircle2 size={16} />
                <span>{successMessage}</span>
              </div>
            )}

            {errorMessage && (
              <div className="form-feedback form-feedback-error" role="alert">
                <AlertCircle size={16} />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="contact-form-footer">
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 size={16} className="spin-icon" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <Send size={15} />
                    <span>Send Message</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
}
