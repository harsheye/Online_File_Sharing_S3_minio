import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { HiChevronLeft, HiChevronRight } from 'react-icons/hi2';
import { fileService } from '../services/api';
import ToastStack from '../components/ToastStack';
import VideoPlayer from '../components/VideoPlayer';
import '../styles/Dashboard.css';

function FileViewer({ isAuthenticated, linkMode = 'id' }) {
  const { fileId, shareToken, publicShareToken } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [requestingAccess, setRequestingAccess] = useState(false);
  const [requestStatus, setRequestStatus] = useState('');
  const [notifications, setNotifications] = useState([]);
  const playlist = Array.isArray(location.state?.playlist) ? location.state.playlist : [];
  const currentPlaylistIndex = playlist.findIndex((entry) => String(entry.id) === String(fileId));
  const hasPlaylistNavigation = linkMode === 'id' && currentPlaylistIndex !== -1 && playlist.length > 1;
  const disableContextMenu =
    linkMode !== 'id' && file?.permission?.accessLevel === 'view' && file?.permission?.canView;

  const pushNotification = (message, type = 'error') => {
    const id = `${Date.now()}-${Math.random()}`;
    setNotifications((current) => [...current, { id, message, type }]);
    window.setTimeout(() => {
      setNotifications((current) => current.filter((notification) => notification.id !== id));
    }, 3200);
  };

  useEffect(() => {
    if (!error) return;
    pushNotification(error, 'error');
  }, [error]);

  useEffect(() => {
    let objectUrl = '';

    const loadPreviewForFile = async (nextFile, modeOverride = linkMode) => {
      if (!nextFile?.permission?.canView) {
        return;
      }

      const blobResponse =
        modeOverride === 'private'
          ? await fileService.viewPrivateLinkFile(shareToken)
          : modeOverride === 'public'
            ? await fileService.viewPublicLinkFile(publicShareToken)
            : await fileService.viewFile(nextFile.id || fileId);
      objectUrl = URL.createObjectURL(blobResponse.data);
      setPreviewUrl(objectUrl);
    };

    const loadFile = async () => {
      setLoading(true);
      setError('');
      setRequestStatus('');

      try {
        const detailResponse =
          linkMode === 'private'
            ? await fileService.getPrivateLinkDetails(shareToken)
            : linkMode === 'public'
              ? await fileService.getPublicLinkDetails(publicShareToken)
              : await fileService.getFileDetails(fileId);
        const nextFile = detailResponse.data;
        setFile(nextFile);
        await loadPreviewForFile(nextFile);
      } catch (err) {
        if (linkMode === 'private' && err.response?.status === 403) {
          const deniedFile = err.response?.data?.file || null;

          if (isAuthenticated && deniedFile?.id) {
            try {
              const fallbackDetailResponse = await fileService.getFileDetails(deniedFile.id);
              const accessibleFile = fallbackDetailResponse.data;
              setFile(accessibleFile);
              await loadPreviewForFile(accessibleFile, 'id');
              setError('');
              setRequestStatus('');
              setLoading(false);
              return;
            } catch (fallbackError) {
              setFile(deniedFile);
              setRequestStatus(err.response?.data?.latestRequest?.status || '');
              setError(
                fallbackError.response?.data?.message || err.response?.data?.message || 'Failed to load file'
              );
              setLoading(false);
              return;
            }
          }

          setFile(deniedFile);
          setRequestStatus(err.response?.data?.latestRequest?.status || '');
        }
        setError(err.response?.data?.message || 'Failed to load file');
      } finally {
        setLoading(false);
      }
    };

    loadFile();

    return () => {
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [fileId, shareToken, publicShareToken, linkMode, isAuthenticated]);

  const handleDownload = async () => {
    try {
      const response =
        linkMode === 'private'
          ? await fileService.downloadPrivateLinkFile(shareToken)
          : linkMode === 'public'
            ? await fileService.downloadPublicLinkFile(publicShareToken)
            : await fileService.downloadFile(fileId);
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', file.display_name || file.file_name);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      setError(err.response?.data?.message || 'Download failed');
    }
  };

  const handleRequestAccess = async () => {
    if (!shareToken) return;
    setRequestingAccess(true);
    try {
      await fileService.requestAccessToPrivateLink(shareToken);
      setRequestStatus('pending');
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to request access');
    } finally {
      setRequestingAccess(false);
    }
  };

  const navigatePlaylist = (direction) => {
    if (!hasPlaylistNavigation) return;
    const nextIndex = (currentPlaylistIndex + direction + playlist.length) % playlist.length;
    const nextEntry = playlist[nextIndex];
    navigate(`/file/${nextEntry.id}`, {
      state: {
        ...location.state,
        currentId: nextEntry.id,
      },
    });
  };

  const renderPreview = () => {
    if (!file || !previewUrl) {
      return <div className="preview-empty">No preview available.</div>;
    }

    if (file.preview_kind === 'image') {
      return <img src={previewUrl} alt={file.display_name} className="viewer-image" />;
    }

    if (file.preview_kind === 'video') {
      return <VideoPlayer src={previewUrl} className="viewer-frame custom-viewer-player" />;
    }

    if (file.preview_kind === 'pdf') {
      return <iframe title={file.display_name} src={previewUrl} className="viewer-frame viewer-pdf-frame" />;
    }

    if (file.preview_kind === 'text') {
      return <iframe title={file.display_name} src={previewUrl} className="viewer-frame" />;
    }

    return <div className="preview-empty">This file type can be downloaded but not previewed inline.</div>;
  };

  return (
    <div
      className="workspace-shell public-shell"
      onContextMenu={(event) => {
        if (disableContextMenu) {
          event.preventDefault();
        }
      }}
    >
      <ToastStack
        notifications={notifications}
        onDismiss={(id) => setNotifications((current) => current.filter((notification) => notification.id !== id))}
      />
      <main className="workspace-main full-width">
        <header className="dashboard-header">
          <div className="header-copy">
            <h1>{file?.display_name || 'Opening file'}</h1>
          </div>

          <div className="header-actions">
            <button className="button button-secondary" onClick={() => navigate(-1)}>
              Back
            </button>
            {file?.permission?.canDownload && (
              <button className="button button-primary" onClick={handleDownload}>
                Download
              </button>
            )}
            <Link className="button button-secondary" to={isAuthenticated ? '/drive' : '/explore'}>
              {isAuthenticated ? 'Drive' : 'Explore'}
            </Link>
          </div>
        </header>

        <div className="dashboard-content">
          {loading ? (
            <p className="empty-panel">Loading preview...</p>
          ) : error && linkMode === 'private' && !previewUrl ? (
            <div className={`viewer-layout ${['pdf', 'video'].includes(file?.preview_kind) ? 'viewer-layout-wide' : ''}`.trim()}>
              <section className="viewer-panel">
                <div className="preview-empty">
                  <div>
                    <p>{error}</p>
                    {isAuthenticated ? (
                      <button type="button" className="button button-primary" onClick={handleRequestAccess} disabled={requestingAccess || requestStatus === 'pending'}>
                        {requestStatus === 'pending' ? 'Request pending' : requestingAccess ? 'Sending request...' : 'Request access'}
                      </button>
                    ) : (
                      <Link className="button button-primary" to="/login">Login to request access</Link>
                    )}
                  </div>
                </div>
              </section>
              <aside className="viewer-meta">
                <h2>Details</h2>
                <p><strong>Name:</strong> {file?.display_name || 'Private file'}</p>
                <p><strong>Type:</strong> {file?.mime_type || 'Unknown'}</p>
                <p><strong>Private link:</strong> {file?.private_url || window.location.href}</p>
                <p><strong>Request status:</strong> {requestStatus || 'Not requested'}</p>
              </aside>
            </div>
          ) : (
            <div className={`viewer-layout ${['pdf', 'video'].includes(file?.preview_kind) ? 'viewer-layout-wide' : ''}`.trim()}>
              <aside className="viewer-meta viewer-actions-panel">
                <h2>Actions</h2>
                <div className="viewer-action-list">
                  <button className="button button-secondary" onClick={() => navigate(-1)}>
                    Back
                  </button>
                  {file?.permission?.canDownload && (
                    <button className="button button-primary" onClick={handleDownload}>
                      Download
                    </button>
                  )}
                  <Link className="button button-secondary" to={isAuthenticated ? '/drive' : '/explore'}>
                    {isAuthenticated ? 'Drive' : 'Explore'}
                  </Link>
                </div>
              </aside>
              <section className="viewer-panel">
                {renderPreview()}
                {hasPlaylistNavigation && (
                  <>
                  <button
                    type="button"
                    className="viewer-inline-nav viewer-inline-nav-left"
                    onClick={() => navigatePlaylist(-1)}
                    aria-label="Previous file"
                  >
                    <HiChevronLeft />
                  </button>
                  <button
                    type="button"
                    className="viewer-inline-nav viewer-inline-nav-right"
                    onClick={() => navigatePlaylist(1)}
                    aria-label="Next file"
                  >
                    <HiChevronRight />
                  </button>
                  </>
                )}
              </section>
              <aside className="viewer-meta">
                <h2>Details</h2>
                <p><strong>Name:</strong> {file?.display_name}</p>
                <p><strong>Path:</strong> {file?.path || 'Root'}</p>
                <p><strong>Type:</strong> {file?.mime_type || 'Unknown'}</p>
                <p><strong>Permission:</strong> {file?.permission?.accessLevel || file?.permission?.role}</p>
                <p><strong>Public:</strong> {file?.is_public ? 'Yes' : 'No'}</p>
                {file?.private_url && <p><strong>Private link:</strong> {file.private_url}</p>}
                {file?.public_url && <p><strong>Public link:</strong> {file.public_url}</p>}
                <p><strong>Validation:</strong> {file?.permission?.canView ? 'Access granted' : 'Access blocked'}</p>
              </aside>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default FileViewer;
