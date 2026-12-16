import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Footer } from '../components/layout/Footer';
import { SidebarNav } from '../components/layout/SidebarNav';
import { AboutSection } from '../components/portfolio/AboutSection';
import { ContactSection } from '../components/portfolio/ContactSection';
import { EducationSection } from '../components/portfolio/EducationSection';
import { ExperienceSection } from '../components/portfolio/ExperienceSection';
import { HeroSection } from '../components/portfolio/HeroSection';
import { ProjectsSection } from '../components/portfolio/ProjectsSection';
import { SkillsSection } from '../components/portfolio/SkillsSection';
import { getApiErrorMessage } from '../lib/api';
import { fetchPublicEducation, type Education } from '../lib/educationApi';
import { fetchPublicExperience, type Experience } from '../lib/experienceApi';
import { fetchPublicProjects, type ProjectPublic } from '../lib/projectsApi';
import { fetchPublicSettings, type SiteSettings } from '../lib/settingsApi';
import {
  fetchPublicSkills,
  type Skill,
  type SkillCategoryGroup,
} from '../lib/skillsApi';
import './HomePage.css';

interface ResourceState<T> {
  data: T;
  loading: boolean;
  error: string | null;
}

const DEFAULT_CV_DOWNLOAD_URL = '/Murotnen-Goyit-CV.pdf';

export default function HomePage() {
  const [settingsState, setSettingsState] = useState<ResourceState<SiteSettings | null>>({
    data: null,
    loading: true,
    error: null,
  });
  const [projectsState, setProjectsState] = useState<ResourceState<ProjectPublic[]>>({
    data: [],
    loading: true,
    error: null,
  });
  const [skillsState, setSkillsState] = useState<
    ResourceState<{ items: Skill[]; categories: SkillCategoryGroup[] }>
  >({
    data: { items: [], categories: [] },
    loading: true,
    error: null,
  });
  const [experienceState, setExperienceState] = useState<ResourceState<Experience[]>>({
    data: [],
    loading: true,
    error: null,
  });
  const [educationState, setEducationState] = useState<ResourceState<Education[]>>({
    data: [],
    loading: true,
    error: null,
  });

  const loadSettings = useCallback(async () => {
    setSettingsState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const data = await fetchPublicSettings();
      setSettingsState({ data, loading: false, error: null });
    } catch (err) {
      setSettingsState((prev) => ({
        ...prev,
        loading: false,
        error: getApiErrorMessage(err, 'Failed to load profile settings.'),
      }));
    }
  }, []);

  const loadProjects = useCallback(async () => {
    setProjectsState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const response = await fetchPublicProjects({ page: 1, page_size: 20 });
      setProjectsState({ data: response.items, loading: false, error: null });
    } catch (err) {
      setProjectsState((prev) => ({
        ...prev,
        loading: false,
        error: getApiErrorMessage(err, 'Failed to load projects.'),
      }));
    }
  }, []);

  const loadSkills = useCallback(async () => {
    setSkillsState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const response = await fetchPublicSkills();
      setSkillsState({
        data: { items: response.items, categories: response.categories },
        loading: false,
        error: null,
      });
    } catch (err) {
      setSkillsState((prev) => ({
        ...prev,
        loading: false,
        error: getApiErrorMessage(err, 'Failed to load skills.'),
      }));
    }
  }, []);

  const loadExperience = useCallback(async () => {
    setExperienceState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const response = await fetchPublicExperience();
      setExperienceState({ data: response.items, loading: false, error: null });
    } catch (err) {
      setExperienceState((prev) => ({
        ...prev,
        loading: false,
        error: getApiErrorMessage(err, 'Failed to load experience.'),
      }));
    }
  }, []);

  const loadEducation = useCallback(async () => {
    setEducationState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const response = await fetchPublicEducation();
      setEducationState({ data: response.items, loading: false, error: null });
    } catch (err) {
      setEducationState((prev) => ({
        ...prev,
        loading: false,
        error: getApiErrorMessage(err, 'Failed to load education.'),
      }));
    }
  }, []);

  useEffect(() => {
    void Promise.all([
      loadSettings(),
      loadProjects(),
      loadSkills(),
      loadExperience(),
      loadEducation(),
    ]);
  }, [loadSettings, loadProjects, loadSkills, loadExperience, loadEducation]);

  useEffect(() => {
    const settings = settingsState.data;
    if (settings?.is_configured && settings.full_name) {
      const titleSuffix = settings.professional_title ? ` — ${settings.professional_title}` : '';
      document.title = `${settings.full_name}${titleSuffix}`;
    }
  }, [settingsState.data]);

  const cvUrl = settingsState.data?.cv_url?.trim() || DEFAULT_CV_DOWNLOAD_URL;

  return (
    <div className="portfolio-shell">
      <Link
        to="/admin/login"
        className="admin-portal-dot"
        aria-label="Admin login"
        title="Admin login"
      />
      <SidebarNav settings={settingsState.data} cvUrl={cvUrl} />

      <div className="portfolio-main-wrap">
        <main className="portfolio-main">
          <HeroSection
            settings={settingsState.data}
            projectCount={projectsState.data.length}
            skillCount={skillsState.data.items.length}
            experienceCount={experienceState.data.length}
            topSkills={skillsState.data.items}
          />

          <AboutSection
            settings={settingsState.data}
            loading={settingsState.loading}
            error={settingsState.error}
            onRetry={loadSettings}
            cvUrl={cvUrl}
          />

          <ProjectsSection
            projects={projectsState.data}
            loading={projectsState.loading}
            error={projectsState.error}
            onRetry={loadProjects}
          />

          <SkillsSection
            categories={skillsState.data.categories}
            loading={skillsState.loading}
            error={skillsState.error}
            onRetry={loadSkills}
          />

          <ExperienceSection
            items={experienceState.data}
            loading={experienceState.loading}
            error={experienceState.error}
            onRetry={loadExperience}
          />

          <EducationSection
            items={educationState.data}
            loading={educationState.loading}
            error={educationState.error}
            onRetry={loadEducation}
          />

          <ContactSection settings={settingsState.data} />
        </main>

        <Footer settings={settingsState.data} />
      </div>
    </div>
  );
}
