import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { projectService } from '../services/projectService';
import { handoverService } from '../services/handoverService';
import { useToast } from '../context/ToastContext';
import {
  EMPTY_SECTIONS,
  HandoverFormSections,
} from '../components/handover/HandoverFormSections';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export function HandoverCreatePage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [project, setProject] = useState(null);
  const [title, setTitle] = useState('');
  const [sections, setSections] = useState({ ...EMPTY_SECTIONS });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    projectService
      .getById(projectId)
      .then((res) => {
        const p = res.data.project;
        setProject(p);
        setTitle(`${p.title} — Technical Handover`);
        if (p.technologies?.length > 0) {
          setSections((prev) => ({
            ...prev,
            technologiesAndFrameworks: p.technologies,
            projectOverview: p.description || '',
            projectObjectives: p.objectives || '',
          }));
        }
      })
      .catch((err) => setError(err.message || 'Could not load project.'))
      .finally(() => setLoading(false));
  }, [projectId]);

  const handleSaveDraft = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const res = await handoverService.create({
        project: projectId,
        title: title.trim(),
        sections,
      });
      showToast('Handover draft saved to MongoDB.', 'success');
      navigate(`/handovers/${res.data.handover._id}`);
    } catch (err) {
      setError(err.message || 'Failed to save handover draft.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner label="Preparing handover template..." />;
  if (!project) return <div className="alert alert-danger">{error || 'Project not found.'}</div>;

  return (
    <form onSubmit={handleSaveDraft} className="form-stack">
      <div className="page-header">
        <div>
          <span className="project-code">{project.code}</span>
          <h1 className="page-heading" style={{ marginTop: 6 }}>
            Prepare Project Handover
          </h1>
          <p className="page-subheading">
            Document all 17 handover sections plus testing instructions. You can save as draft and
            refine anytime before submitting.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link to={`/projects/${projectId}`} className="btn btn-secondary">
            Cancel
          </Link>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving Draft...' : 'Save as Draft'}
          </button>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="card">
        <div className="form-group">
          <label className="form-label" htmlFor="ho-title">
            Handover Title *
          </label>
          <input
            id="ho-title"
            className="input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>
      </div>

      <HandoverFormSections sections={sections} onChange={setSections} />
    </form>
  );
}
