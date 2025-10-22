import React, { useState, useEffect } from "react";
import axios from "axios";

// Remove Source Overview from sidebar
const SIDEBAR_ITEMS = [
  { key: "workspace", label: "Workspace Info" },
  { key: "connections", label: "Running Connections" },
  { key: "sources", label: "Sources" },
  { key: "destinations", label: "Destinations" },
];

const sidebarStyle = {
  width: 240,
  background: "linear-gradient(180deg, #18181b 80%, #6366f1 120%)",
  color: "#fff",
  height: "100vh",
  display: "flex",
  flexDirection: "column",
  justifyContent: "space-between",
  position: "fixed",
  left: 0,
  top: 0,
  padding: "32px 0 32px 0",
  boxShadow: "2px 0 12px rgba(0,0,0,0.15)",
  borderTopRightRadius: 24,
  borderBottomRightRadius: 24,
};

const menuStyle = {
  flex: 1,
};

const menuItemStyle = (active) => ({
  padding: "16px 32px",
  cursor: "pointer",
  background: active ? "#27272a" : "none",
  fontWeight: active ? "bold" : "normal",
  borderLeft: active ? "4px solid #6366f1" : "4px solid transparent",
  transition: "background 0.2s, border 0.2s",
  borderRadius: active ? "8px" : "0",
  margin: "4px 0",
  color: active ? "#6366f1" : "#fff",
  boxShadow: active ? "0 2px 8px rgba(99,102,241,0.08)" : "none",
});

const contentStyle = {
  marginLeft: 260,
  padding: "40px",
  minHeight: "100vh",
  background: "#232326",
  color: "#fff",
};

const App = () => {
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [token, setToken] = useState("");
  const [workspaceResponse, setWorkspaceResponse] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [connections, setConnections] = useState([]);
  const [sources, setSources] = useState([]);
  const [destinations, setDestinations] = useState([]);
  const [error, setError] = useState("");
  const [loggedIn, setLoggedIn] = useState(false);
  const [activeTab, setActiveTab] = useState("workspace");
  const [jobPrefixSearch, setJobPrefixSearch] = useState("");
  const [jobPrefixes, setJobPrefixes] = useState({});
  const [selectedConnections, setSelectedConnections] = useState([]);
  const [selectedJobs, setSelectedJobs] = useState([]);
  const [selectedSources, setSelectedSources] = useState([]);
  const [selectedDestinations, setSelectedDestinations] = useState([]);
  const [sourceSearch, setSourceSearch] = useState("");
  const [destinationSearch, setDestinationSearch] = useState("");
  const [connectionSearch, setConnectionSearch] = useState("");
  const [prefixesLoaded, setPrefixesLoaded] = useState(false);
  const [schemasBySource, setSchemasBySource] = useState({});

  const filteredSources = sources.filter(
    (src) =>
      (src.name || src.sourceId)
        .toLowerCase()
        .includes(sourceSearch.toLowerCase())
  );

  const filteredDestinations = destinations.filter(
    (dst) =>
      (dst.name || dst.destinationId)
        .toLowerCase()
        .includes(destinationSearch.toLowerCase())
  );

  const filteredConnections = connections.filter(
    (conn) =>
      (conn.name || conn.connectionId || "")
        .toLowerCase()
        .includes(connectionSearch.toLowerCase())
  );

  // Handles login and initial data fetch
  const fetchTokenAndWorkspace = async () => {
    try {
      // Get access token
      const tokenResponse = await axios.post(
        "http://localhost:5001/proxy/token",
        {
          client_id: clientId,
          client_secret: clientSecret,
        },
        {
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
        }
      );
      const accessToken = tokenResponse.data.access_token;
      setToken(accessToken);
      localStorage.setItem("airbyte_token", accessToken);

      // Create or fetch workspace
      const workspaceResp = await axios.post(
        "http://localhost:5001/proxy/workspaces",
        { name: "UpdatedUITest" },
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
        }
      );
      setWorkspaceResponse(workspaceResp.data);

      // Get jobs
      const jobsResponse = await axios.get(
        "http://localhost:5001/proxy/jobs",
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: "application/json",
            "Content-Type": "application/json",
          },
        }
      );
      setJobs(jobsResponse.data.data || []);

      // Get connections
      const connectionsResponse = await axios.get(
        "http://localhost:5001/proxy/connections",
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: "application/json",
            "Content-Type": "application/json",
          },
        }
      );
      setConnections(connectionsResponse.data.data || []);
      const sourcesResponse = await axios.get(
        "http://localhost:5001/proxy/sources",
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: "application/json",
            "Content-Type": "application/json",
          },
        }
      );
      setSources(sourcesResponse.data.data || []);
      const destinationsResponse = await axios.get(
        "http://localhost:5001/proxy/destinations",
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: "application/json",
            "Content-Type": "application/json",
          },
        }
      );
      setDestinations(destinationsResponse.data.data || []);
      setLoggedIn(true);
    } catch (err) {
      setError("Login failed");
    }
  };

  // Auto-login if token exists
  useEffect(() => {
    const savedToken = localStorage.getItem("airbyte_token");
    if (savedToken) setToken(savedToken);
  }, []);

  // Fetch streams for each connection when token or connections change
  useEffect(() => {
    if (token && connections.length > 0) {
      const fetchStreamsAndStatus = async () => {
        const updatedConnections = await Promise.all(
          connections.map(async (conn) => {
            try {
              // Fetch schema details
              const streamsResp = await axios.get(
                `http://localhost:5001/proxy/streams?sourceId=${conn.sourceId}&destinationId=${conn.destinationId}`,
                {
                  headers: {
                    Authorization: `Bearer ${token}`,
                    Accept: "application/json",
                  },
                }
              );
              const schemaStreams = streamsResp.data.streams || [];

              // Fetch enabled/disabled status
              const statusResp = await axios.get(
                `http://localhost:5001/proxy/connection-catalog/${conn.connectionId}`,
                {
                  headers: {
                    Authorization: `Bearer ${token}`,
                    Accept: "application/json",
                  },
                }
              );
              const statusStreams = statusResp.data.streams || [];

              // Merge by stream name
              const mergedStreams = schemaStreams.map((schemaStream) => {
                const statusObj = statusStreams.find(
                  (s) => s.name === schemaStream.name
                );
                return {
                  ...schemaStream,
                  enabled: statusObj ? statusObj.selected : false,
                };
              });

              return {
                ...conn,
                streams: mergedStreams,
              };
            } catch {
              return { ...conn, streams: [] };
            }
          })
        );
        setConnections(updatedConnections);
      };
      fetchStreamsAndStatus();
    }
    // eslint-disable-next-line
  }, [token, connections.length]);

  useEffect(() => {
    const savedPrefixes = localStorage.getItem("airbyte_job_prefixes");
    if (savedPrefixes) {
      setJobPrefixes(JSON.parse(savedPrefixes));
    }
    setPrefixesLoaded(true);
  }, []);

  useEffect(() => {
    localStorage.setItem("airbyte_job_prefixes", JSON.stringify(jobPrefixes));
  }, [jobPrefixes]);

  // --- Fetch all schemas for each source ---
  const fetchSchemasForSource = async (sourceId) => {
    try {
      // You may need to adjust this endpoint to match your backend
      const resp = await axios.get(
        `http://localhost:5001/proxy/streams?sourceId=${sourceId}&destinationId=`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      // Assume resp.data.streams is an array of schema/stream objects
      setSchemasBySource((prev) => ({
        ...prev,
        [sourceId]: resp.data.streams || [],
      }));
    } catch {
      setSchemasBySource((prev) => ({
        ...prev,
        [sourceId]: [],
      }));
    }
  };

  // Fetch schemas for all sources when sources or token changes
  useEffect(() => {
    if (token && sources.length > 0) {
      sources.forEach((src) => {
        if (!schemasBySource[src.sourceId]) {
          fetchSchemasForSource(src.sourceId);
        }
      });
    }
    // eslint-disable-next-line
  }, [token, sources]);

  // --- Build source → connections map ---
  const sourceConnectionsMap = {};
  sources.forEach((src) => {
    sourceConnectionsMap[src.sourceId] = connections.filter(
      (conn) => conn.sourceId === src.sourceId
    );
  });

  // --- Build stream → connection count map ---
  const streamConnectionCount = {};
  connections.forEach((conn) => {
    (conn.streams || []).forEach((stream) => {
      const key = stream.name || stream.streamId;
      streamConnectionCount[key] = (streamConnectionCount[key] || 0) + 1;
    });
  });

  if (!loggedIn) {
    // Show login form if not logged in
    return (
      <div style={{ ...contentStyle, marginLeft: 0 }}>
        <h1>Login to Airbyte</h1>
        <input
          type="text"
          value={clientId}
          onChange={(e) => setClientId(e.target.value)}
          placeholder="Client ID"
          style={{ marginBottom: 8, width: 240, padding: 8 }}
        />
        <br />
        <input
          type="password"
          value={clientSecret}
          onChange={(e) => setClientSecret(e.target.value)}
          placeholder="Client Secret"
          style={{ marginBottom: 8, width: 240, padding: 8 }}
        />
        <br />
        <button
          onClick={fetchTokenAndWorkspace}
          style={{
            background: "#6366f1",
            color: "#fff",
            border: "none",
            borderRadius: 4,
            padding: "8px 24px",
            cursor: "pointer",
            fontWeight: "bold",
            transition: "background 0.2s",
          }}
          onMouseOver={e => e.currentTarget.style.background = "#818cf8"}
          onMouseOut={e => e.currentTarget.style.background = "#6366f1"}
        >
          Login
        </button>
        {error && <p style={{ color: "red" }}>{error}</p>}
      </div>
    );
  }

  // Job handlers
  const handleCancelJob = async (jobId) => {
    if (!window.confirm("Are you sure you want to cancel this job?")) return;
    try {
      await axios.delete(
        `http://localhost:5001/proxy/jobs/${jobId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      setJobs((prev) => prev.filter((job) => job.jobId !== jobId));
      setSelectedJobs((prev) => prev.filter((id) => id !== jobId));
    } catch (err) {
      alert("Failed to cancel job.");
    }
  };

  const handleBulkCancelJobs = async () => {
    const cancellableJobs = selectedJobs.filter(
      jobId => jobs.find(job => job.jobId === jobId)?.status === "running"
    );
    if (cancellableJobs.length === 0) {
      alert("No running jobs selected to cancel.");
      return;
    }
    if (!window.confirm("Are you sure you want to cancel the selected jobs?")) return;
    try {
      await Promise.all(
        cancellableJobs.map((jobId) =>
          axios.delete(
            `http://localhost:5001/proxy/jobs/${jobId}`,
            {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          )
        )
      );
      setJobs((prev) => prev.filter((job) => !cancellableJobs.includes(job.jobId)));
      setSelectedJobs([]);
    } catch (err) {
      alert("Failed to cancel one or more jobs.");
    }
  };

  const handleSelectJob = (jobId) => {
    setSelectedJobs((prev) =>
      prev.includes(jobId)
        ? prev.filter((id) => id !== jobId)
        : [...prev, jobId]
    );
  };

  const handleSelectAllJobs = () => {
    const runningJobs = jobs.filter(job => job.status === "running");
    if (selectedJobs.length === runningJobs.length) {
      setSelectedJobs([]);
    } else {
      setSelectedJobs(runningJobs.map(job => job.jobId));
    }
  };

  // Connection handlers
  const handleDeleteConnection = async (connectionId) => {
    if (!window.confirm("Are you sure you want to delete the selected connection?")) return;
    try {
      await axios.delete(
        `http://localhost:5001/proxy/connections/${connectionId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      setConnections(prev => prev.filter(conn => conn.connectionId !== connectionId));
    } catch (err) {
      alert("Failed to delete connection.");
    }
  };

  const handleSelectConnection = (connectionId) => {
    setSelectedConnections((prev) =>
      prev.includes(connectionId)
        ? prev.filter((id) => id !== connectionId)
        : [...prev, connectionId]
    );
  };

  const handleSelectAllSources = () => {
    if (selectedSources.length === filteredSources.length) {
      setSelectedSources([]);
    } else {
      setSelectedSources(filteredSources.map((src) => src.sourceId));
    }
  };

  const handleSelectSource = (sourceId) => {
    setSelectedSources((prev) =>
      prev.includes(sourceId)
        ? prev.filter((id) => id !== sourceId)
        : [...prev, sourceId]
    );
  };

  // Bulk delete confirmation for connections
  const handleBulkDelete = async () => {
    // First prompt for typing "delete"
    const confirmText = window.prompt('Type "delete" to confirm bulk deletion of selected connections:');
    if (confirmText !== "delete") {
      alert('Bulk delete cancelled. You must type "delete" to confirm.');
      return;
    }
    // Then show the normal confirm dialog
    if (!window.confirm("Are you sure you want to delete the selected connections?")) return;
    try {
      await Promise.all(
        selectedConnections.map((connectionId) =>
          axios.delete(
            `http://localhost:5001/proxy/connections/${connectionId}`,
            {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          )
        )
      );
      setConnections((prev) =>
        prev.filter((conn) => !selectedConnections.includes(conn.connectionId))
      );
      setSelectedConnections([]);
    } catch (err) {
      alert("Failed to delete one or more connections.");
    }
  };

  const handleBulkDeleteSources = async () => {
    const confirmText = window.prompt('Type "delete" to confirm bulk deletion of selected sources:');
    if (confirmText !== "delete") {
      alert('Bulk delete cancelled. You must type "delete" to confirm.');
      return;
    }
    if (!window.confirm("Are you sure you want to delete the selected sources?")) return;
    try {
      await Promise.all(
        selectedSources.map((sourceId) =>
          axios.delete(
            `http://localhost:5001/proxy/sources/${sourceId}`,
            {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          )
        )
      );
      setSources((prev) => prev.filter((src) => !selectedSources.includes(src.sourceId)));
      setSelectedSources([]);
    } catch (err) {
      alert("Failed to delete one or more sources.");
    }
  };

  // Individual delete confirmation for sources
  const handleDeleteSource = async (sourceId) => {
    if (!window.confirm("Are you sure you want to delete the selected source?")) return;
    try {
      await axios.delete(
        `http://localhost:5001/proxy/sources/${sourceId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      setSources((prev) => prev.filter((src) => src.sourceId !== sourceId));
      setSelectedSources((prev) => prev.filter((id) => id !== sourceId));
    } catch (err) {
      alert("Failed to delete source.");
    }
  };

  // Destination handlers
  const handleSelectDestination = (destinationId) => {
    setSelectedDestinations((prev) =>
      prev.includes(destinationId)
        ? prev.filter((id) => id !== destinationId)
        : [...prev, destinationId]
    );
  };

  const handleSelectAllDestinations = () => {
    if (selectedDestinations.length === filteredDestinations.length) {
      setSelectedDestinations([]);
    } else {
      setSelectedDestinations(filteredDestinations.map((dst) => dst.destinationId));
    }
  };

  const handleDeleteDestination = async (destinationId) => {
    if (!window.confirm("Are you sure you want to delete this destination?")) return;
    try {
      await axios.delete(
        `http://localhost:5001/proxy/destinations/${destinationId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      setDestinations((prev) => prev.filter((dst) => dst.destinationId !== destinationId));
      setSelectedDestinations((prev) => prev.filter((id) => id !== destinationId));
    } catch (err) {
      alert("Failed to delete destination.");
    }
  };

  const handleBulkDeleteDestinations = async () => {
    const confirmText = window.prompt('Type "delete" to confirm bulk deletion of selected destinations:');
    if (confirmText !== "delete") {
      alert('Bulk delete cancelled. You must type "delete" to confirm.');
      return;
    }
    if (!window.confirm("Are you sure you want to delete the selected destinations?")) return;
    try {
      await Promise.all(
        selectedDestinations.map((destinationId) =>
          axios.delete(
            `http://localhost:5001/proxy/destinations/${destinationId}`,
            {
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          )
        )
      );
      setDestinations((prev) => prev.filter((dst) => !selectedDestinations.includes(dst.destinationId)));
      setSelectedDestinations([]);
    } catch (err) {
      alert("Failed to delete one or more destinations.");
    }
  };

  // Main content logic
  let mainContent = null;
  if (activeTab === "workspace") {
    mainContent = (
      <div>
        <h1 style={{ marginTop: 0 }}>Workspace Info</h1>
        {workspaceResponse ? (
          <div style={{ color: "#fff", marginBottom: 24, fontSize: 18 }}>
            <div><strong>Name:</strong> {workspaceResponse.name}</div>
            <div><strong>ID:</strong> {workspaceResponse.workspaceId}</div>
            <div><strong>Data Residency:</strong> {workspaceResponse.dataResidency}</div>
          </div>
        ) : (
          <p>No workspace info found.</p>
        )}
      </div>
    );
  } else if (activeTab === "connections") {
    // Sort filteredConnections by source name (not sourceId)
    const sortedConnections = [...filteredConnections].sort((a, b) => {
      const sourceA = sources.find(src => src.sourceId === a.sourceId);
      const sourceB = sources.find(src => src.sourceId === b.sourceId);
      const nameA = (sourceA?.name || "").toLowerCase();
      const nameB = (sourceB?.name || "").toLowerCase();
      if (nameA < nameB) return -1;
      if (nameA > nameB) return 1;
      return 0;
    });

    mainContent = (
      <div>
        <h1 style={{ marginTop: 0 }}>Running Connections</h1>
        <div style={{ marginBottom: 16 }}>
          <input
            type="text"
            placeholder="Search connections..."
            value={connectionSearch}
            onChange={e => setConnectionSearch(e.target.value)}
            style={{ padding: 8, width: 240, marginRight: 16 }}
          />
          {selectedConnections.length > 0 && (
            <button
              onClick={handleBulkDelete}
              style={{
                background: "#ef4444",
                color: "#fff",
                border: "none",
                borderRadius: 4,
                padding: "8px 24px",
                cursor: "pointer",
                fontWeight: "bold",
                marginLeft: 8,
              }}
            >
              Delete Selected ({selectedConnections.length})
            </button>
          )}
        </div>
        {sortedConnections.length > 0 ? (
          <table style={{ width: "100%", background: "#18181b", borderRadius: 8, color: "#fff" }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>
                  <input
                    type="checkbox"
                    checked={selectedConnections.length === filteredConnections.length}
                    onChange={() => {
                      if (selectedConnections.length === filteredConnections.length) {
                        setSelectedConnections([]);
                      } else {
                        setSelectedConnections(filteredConnections.map((conn) => conn.connectionId));
                      }
                    }}
                    style={{ cursor: "pointer" }}
                  />
                </th>
                <th style={{ textAlign: "left", padding: 8 }}>Connection Name</th>
                <th style={{ textAlign: "left", padding: 8 }}>Status</th>
                <th style={{ textAlign: "left", padding: 8 }}>Source Name</th>
                <th style={{ textAlign: "left", padding: 8 }}>Source ID</th>
                <th style={{ textAlign: "left", padding: 8 }}>Destination ID</th>
                <th style={{ textAlign: "left", padding: 8 }}>Created At</th>
                <th style={{ textAlign: "left", padding: 8 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {sortedConnections.map((conn) => (
                <React.Fragment key={conn.connectionId}>
                  <tr>
                    <td style={{ padding: 8 }}>
                      <input
                        type="checkbox"
                        checked={selectedConnections.includes(conn.connectionId)}
                        onChange={() => handleSelectConnection(conn.connectionId)}
                        style={{ cursor: "pointer" }}
                      />
                    </td>
                    <td style={{ padding: 8 }}>{conn.name || conn.connectionId}</td>
                    <td style={{ padding: 8 }}>{conn.status}</td>
                    <td style={{ padding: 8 }}>
                      {sources.find(src => src.sourceId === conn.sourceId)?.name || conn.sourceId}
                    </td>
                    <td style={{ padding: 8 }}>{conn.sourceId}</td>
                    <td style={{ padding: 8 }}>{conn.destinationId}</td>
                    <td style={{ padding: 8 }}>{conn.createdAt}</td>
                    <td style={{ padding: 8 }}>
                      <button
                        onClick={() => handleDeleteConnection(conn.connectionId)}
                        style={{
                          background: "#ef4444",
                          color: "#fff",
                          border: "none",
                          borderRadius: 4,
                          padding: "6px 14px",
                          cursor: "pointer",
                          fontWeight: "bold",
                        }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                  {/* Show enabled and disabled streams side by side */}
                  {Array.isArray(conn.streams) && conn.streams.length > 0 && (
                    <tr style={{ background: "#232326" }}>
                      <td colSpan={8} style={{ padding: 8 }}>
                        <table style={{ width: "100%", background: "#232326", color: "#fff", borderRadius: 6 }}>
                          <thead>
                            <tr>
                              <th style={{ textAlign: "left", padding: 8 }}>Status</th>
                              <th style={{ textAlign: "left", padding: 8 }}>Available Streams</th>
                            </tr>
                          </thead>
                          <tbody>
                            {conn.streams.map((stream, index) => (
                              <tr key={index}>
                                <td style={{ padding: 8 }}>
                                  {conn.status === "paused" || conn.status === "inactive"
                                    ? <span style={{ color: "#a1a1aa" }}>⏸ Paused</span>
                                    : <span style={{ color: "#22d3ee" }}>● Available</span>}
                                </td>
                                <td style={{ padding: 8 }}>{stream.streamName || stream.name}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                     </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        ) : (
          <p>No connections found.</p>
        )}
      </div>
    );
  } else if (activeTab === "sources") {
    mainContent = (
      <div>
        <h1 style={{ marginTop: 0 }}>Sources</h1>
        {/* --- Existing sources table and controls --- */}
        <div style={{ marginBottom: 16 }}>
          <input
            type="text"
            placeholder="Search sources..."
            value={sourceSearch}
            onChange={e => setSourceSearch(e.target.value)}
            style={{ padding: 8, width: 240, marginRight: 16 }}
          />
          {selectedSources.length > 0 && (
            <button
              onClick={handleBulkDeleteSources}
              style={{
                background: "#ef4444",
                color: "#fff",
                border: "none",
                borderRadius: 4,
                padding: "8px 24px",
                cursor: "pointer",
                fontWeight: "bold",
                marginLeft: 8,
              }}
            >
              Delete Selected ({selectedSources.length})
            </button>
          )}
        </div>
        {filteredSources.length > 0 ? (
          <table style={{ width: "100%", background: "#18181b", borderRadius: 8, color: "#fff" }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>
                  <input
                    type="checkbox"
                    checked={
                      filteredSources.length > 0 &&
                      selectedSources.length === filteredSources.length
                    }
                    onChange={handleSelectAllSources}
                    style={{ cursor: "pointer" }}
                  />
                </th>
                <th style={{ textAlign: "left", padding: 8 }}>Source Name</th>
                <th style={{ textAlign: "left", padding: 8 }}>Source ID</th>
                <th style={{ textAlign: "left", padding: 8 }}>Source Type</th>
                <th style={{ textAlign: "left", padding: 8 }}>Created At</th>
                <th style={{ textAlign: "left", padding: 8 }}>Connections</th>
                <th style={{ textAlign: "left", padding: 8 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredSources.map((src) => {
                // Find all connections for this source
                const sourceConnections = connections.filter(
                  (conn) => conn.sourceId === src.sourceId
                );
                return (
                  <tr key={src.sourceId}>
                    <td style={{ padding: 8 }}>
                      <input
                        type="checkbox"
                        checked={selectedSources.includes(src.sourceId)}
                        onChange={() => handleSelectSource(src.sourceId)}
                        style={{ cursor: "pointer" }}
                      />
                    </td>
                    <td style={{ padding: 8 }}>{src.name || src.sourceId}</td>
                    <td style={{ padding: 8 }}>{src.sourceId}</td>
                    <td style={{ padding: 8 }}>{src.sourceType || "-"}</td>
                    <td style={{ padding: 8 }}>{src.createdAt || "-"}</td>
                    <td style={{ padding: 8 }}>
                      {sourceConnections.length > 0
                        ? sourceConnections.map((conn) => conn.name || conn.connectionId).join(", ")
                        : <span style={{ color: '#a1a1aa' }}>None</span>}
                    </td>
                    <td style={{ padding: 8 }}>
                      <button
                        onClick={() => handleDeleteSource(src.sourceId)}
                        style={{
                          background: "#ef4444",
                          color: "#fff",
                          border: "none",
                          borderRadius: 4,
                          padding: "6px 14px",
                          cursor: "pointer",
                          fontWeight: "bold",
                        }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p>No sources found.</p>
        )}
      </div>
    );
  } else if (activeTab === "destinations") {
    mainContent = (
      <div>
        <h1 style={{ marginTop: 0 }}>Destinations</h1>
        <div style={{ marginBottom: 16 }}>
          <input
            type="text"
            placeholder="Search destinations..."
            value={destinationSearch}
            onChange={e => setDestinationSearch(e.target.value)}
            style={{ padding: 8, width: 240, marginRight: 16 }}
          />
          {selectedDestinations.length > 0 && (
            <button
              onClick={handleBulkDeleteDestinations}
              style={{
                background: "#ef4444",
                color: "#fff",
                border: "none",
                borderRadius: 4,
                padding: "8px 24px",
                cursor: "pointer",
                fontWeight: "bold",
                marginLeft: 8,
              }}
            >
              Delete Selected ({selectedDestinations.length})
            </button>
          )}
        </div>
        {destinations.length > 0 ? (
          <table style={{ width: "100%", background: "#18181b", borderRadius: 8, color: "#fff" }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", padding: 8 }}>
                  <input
                    type="checkbox"
                    checked={
                      destinations.length > 0 &&
                      selectedDestinations.length === destinations.length
                    }
                    onChange={handleSelectAllDestinations}
                    style={{ cursor: "pointer" }}
                  />
                </th>
                <th style={{ textAlign: "left", padding: 8 }}>Destination Name</th>
                <th style={{ textAlign: "left", padding: 8 }}>Destination ID</th>
                <th style={{ textAlign: "left", padding: 8 }}>Destination Type</th>
                <th style={{ textAlign: "left", padding: 8 }}>Created At</th>
                <th style={{ textAlign: "left", padding: 8 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {destinations.map((dst) => (
                <tr key={dst.destinationId}>
                  <td style={{ padding: 8 }}>
                    <input
                      type="checkbox"
                      checked={selectedDestinations.includes(dst.destinationId)}
                      onChange={() => handleSelectDestination(dst.destinationId)}
                      style={{ cursor: "pointer" }}
                    />
                  </td>
                  <td style={{ padding: 8 }}>{dst.name || dst.destinationId}</td>
                  <td style={{ padding: 8 }}>{dst.destinationId}</td>
                  <td style={{ padding: 8 }}>{dst.destinationType || "-"}</td>
                  <td style={{ padding: 8 }}>{dst.createdAt || "-"}</td>
                  <td style={{ padding: 8 }}>
                    <button
                      onClick={() => handleDeleteDestination(dst.destinationId)}
                      style={{
                        background: "#ef4444",
                        color: "#fff",
                        border: "none",
                        borderRadius: 4,
                        padding: "6px 14px",
                        cursor: "pointer",
                        fontWeight: "bold",
                      }}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>No destinations found.</p>
        )}
      </div>
    );
  }
  return (
    <div style={{ display: "flex" }}>
      <div style={sidebarStyle}>
        <div
          style={{
            fontWeight: "bold",
            fontSize: 26,
            letterSpacing: 1,
            padding: "0 0 32px 32px",
          }}
        >
          Airbyte
        </div>
        <div style={menuStyle}>
          {SIDEBAR_ITEMS.map((item) => (
            <div
              key={item.key}
              onClick={() => setActiveTab(item.key)}
              style={menuItemStyle(activeTab === item.key)}
            >
              {item.label}
            </div>
          ))}
        </div>
        {/* Logout button stays at the bottom */}
        <div style={{ padding: "16px", textAlign: "center", marginBottom: 16 }}>
          <button
            onClick={() => {
              setToken("");
              localStorage.removeItem("airbyte_token");
              setLoggedIn(false);
            }}
            style={{
              background: "none",
              color: "#6366f1",
              border: "2px solid #6366f1",
              borderRadius: 4,
              padding: "8px 16px",
              cursor: "pointer",
              fontWeight: "bold",
            }}
          >
            Logout
          </button>
        </div>
      </div>
      <div style={contentStyle}>
        {mainContent}
      </div>
    </div>
  );
};

export default App;