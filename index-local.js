const express = require("express");
const axios = require("axios");
const cors = require("cors");
const app = express();

//app.use(cors({ origin: 'http://localhost:5000', credentials: true})); // React origin'
//app.use(cors(({origin: '*'})));
app.use(cors({
  origin: 'http://localhost:5174',
  credentials: true,
  methods: ['POST', 'GET', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());


// Proxy for token request
app.post("/proxy/token", async (req, res) => {
  const { client_id, client_secret } = req.body;

  if (!client_id || !client_secret) {
    return res.status(400).json({ message: "client_id or client_secret missing" });
  }

  try {
    const response = await axios.post(
      "http://localhost:8000/api/v1/applications/token",
      { client_id, client_secret },
      {
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        validateStatus: () => true, // to capture non-200s without throwing
      }
    );
    console.log("Token response data:", response.data);
    // Log response type
    console.log("→ STATUS:", response.status);
    console.log("→ HEADERS:", response.headers['content-type']);
    console.log("→ RAW RESPONSE:", typeof response.data, "\n", response.data);

    const isHTML = response.headers['content-type']?.includes('text/html');
    if (isHTML) {
      return res.status(response.status).json({
        message: "Airbyte returned HTML (likely error)",
        html: response.data.slice(0, 300) // just the first few chars
      });
    }

    res.status(response.status).json(response.data);
  } catch (error) {
    console.error(" Proxy error:", error.message);
    res.status(500).json({
      message: "Proxy error",
      error: error.message
    });
  }
});

// Proxy for workspace creation

app.post("/proxy/workspaces", async (req, res) => {
  const tokenHeader = req.headers["authorization"];
  const token = req.headers["authorization"];  // use as-is
  console.log("Received token header:", tokenHeader); // Log the received token heade
  console.log("Received token:", token); // Log the received token
  if (!token) {
    return res.status(400).json({ message: "Missing authorization token" });
  }
  console.log("Received request to create workspace with body:", req.body)
  try {
    const response = await axios.post(
      "http://localhost:8000/api/public/v1/workspaces",
      req.body,
      {
        headers: {
          Authorization: token,  // send properly formatted token
          "Content-Type": "application/json",
          Accept: "application/json"
        }
      }
    );
    res.json(response.data);
  } catch (error) {
    console.error(" /proxy/workspaces error:", error?.response?.data || error.message);
    res.status(500).json({
      message: "Workspace proxy failed",
      error: error?.response?.data || error.message
    });
  }
});

const fs = require('fs');
const path = require('path');

const logPath = path.join(__dirname, 'app.log');

function logToFile(message) {
  const timestamp = new Date().toISOString();
  const entry = `[${timestamp}] ${message}\n`;

  fs.appendFile(logPath, entry, (err) => {
    if (err) console.error('Failed to write to log:', err);
  });
}
logToFile("Proxy server started");
app.get("/proxy/jobs", async (req, res) => {
  console.log("Received request for jobs with body:", req.body);
  const token = req.headers["authorization"];
  console.log("Received token:", token);

  if (!token) {
    return res.status(400).json({ message: "Authorization header missing" });
  }

  try {
    const response = await axios.get(
      "http://localhost:8000/api/public/v1/jobs", // Changed
      {
        headers: {
          Authorization: token,
          Accept: "application/json",
          "Content-Type": "application/json"
        },
      }
    );
    console.log("Airbyte API response:", response.data);
    res.json(response.data);
  } catch (error) {
    console.log(" /proxy/jobs error:", error?.response?.data || error.message)
    res.status(500).json({
      message: "Proxy failed",
      error: error?.response?.data || error.message,
    });
  }
});

app.get("/proxy/connections", async (req, res) => {
  const token = req.headers["authorization"];
  console.log("Received token for connections:", token);

  if (!token) {
    return res.status(400).json({ message: "Authorization header missing" });
  }

  try {
    const response = await axios.get(
      "http://localhost:8000/api/public/v1/connections", // Changed
      {
        headers: {
          Authorization: token,
          Accept: "application/json",
          "Content-Type": "application/json"
        },
      }
    );
    console.log("Airbyte Connections API response:", response.data);
    res.json(response.data);
  } catch (error) {
    console.log(" /proxy/connections error:", error?.response?.data || error.message)
    res.status(500).json({
      message: "Proxy failed",
      error: error?.response?.data || error.message,
    });
  }
});

app.delete("/proxy/connections/:connectionId", async (req, res) => {
  const token = req.headers["authorization"];
  const { connectionId } = req.params;

  if (!token) {
    return res.status(400).json({ message: "Authorization header missing" });
  }
  if (!connectionId) {
    return res.status(400).json({ message: "connectionId missing in URL" });
  }

  try {
    const response = await axios.delete(
      `http://localhost:8000/v1/connections/${connectionId}`,
      {
        headers: {
          Authorization: token,
          Accept: "application/json",
        },
      }
    );
    res.status(response.status).json(response.data);
  } catch (error) {
    console.error(" /proxy/connections/:connectionId error:", error?.response?.data || error.message);
    res.status(500).json({
      message: "Delete connection failed",
      error: error?.response?.data || error.message,
    });
  }
});

app.get("/proxy/connections/:connectionId", async (req, res) => {
  const token = req.headers["authorization"];
  const { connectionId } = req.params;

  if (!token) {
    return res.status(400).json({ message: "Authorization header missing" });
  }

  try {
    const response = await axios.get(
      `http://localhost:8000/v1/connections/${connectionId}`,
      {
        headers: {
          Authorization: token,
          Accept: "application/json",
        },
      }
    );
    console.log(`Connection ${connectionId} details:`, JSON.stringify(response.data, null, 2));
    res.json(response.data);
  } catch (error) {
    console.error(`Failed to fetch connection ${connectionId}:`, error?.response?.data || error.message);
    res.status(500).json({
      message: "Failed to fetch connection details",
      error: error?.response?.data || error.message,
    });
  }
});

app.get("/proxy/streams", async (req, res) => {
  const token = req.headers["authorization"];
  const { sourceId, destinationId } = req.query;

  if (!token) {
    return res.status(400).json({ message: "Authorization header missing" });
  }
  if (!sourceId) {
    return res.status(400).json({ message: "sourceId is required" });
  }

  let url;
  if (destinationId) {
    url = `http://localhost:8000/v1/streams?sourceId=${sourceId}&destinationId=${destinationId}`;
  } else {
    url = `http://localhost:8000/v1/streams?sourceId=${sourceId}`;
  }

  try {
    const response = await axios.get(
      url,
      {
        headers: {
          Authorization: token,
          Accept: "application/json",
        },
      }
    );
    console.log("Airbyte /streams response:", response.data);
    // Always return { streams: [...] }
    if (Array.isArray(response.data)) {
      res.json({ streams: response.data });
    } else if (Array.isArray(response.data.streams)) {
      res.json({ streams: response.data.streams });
    } else {
      res.json({ streams: [] });
    }
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch stream properties",
      error: error?.response?.data || error.message,
    });
  }
});
    


app.delete("/proxy/jobs/:jobId", async (req, res) => {
  const token = req.headers["authorization"];
  const { jobId } = req.params;

  if (!token) {
    return res.status(400).json({ message: "Authorization header missing" });
  }
  if (!jobId) {
    return res.status(400).json({ message: "jobId missing in URL" });
  }

  try {
    const response = await axios.delete(
      `http://localhost:8000/v1/jobs/${jobId}`,
      {
        headers: {
          Authorization: token,
          Accept: "application/json",
        },
      }
    );
    res.status(response.status).json(response.data);
  } catch (error) {
    res.status(500).json({
      message: "Failed to cancel job",
      error: error?.response?.data || error.message,
    });
  }
});

// List sources
app.get("/proxy/sources", async (req, res) => {
  const token = req.headers["authorization"];
  if (!token) return res.status(400).json({ message: "Authorization header missing" });
  try {
    const response = await axios.get(
      "http://localhost:8000/api/public/v1/sources", // Changed
      {
        headers: {
          Authorization: token,
          Accept: "application/json",
        },
      }
    );
    res.json(response.data);
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch sources",
      error: error?.response?.data || error.message,
    });
  }
});

// Delete a source
app.delete("/proxy/sources/:sourceId", async (req, res) => {
  const token = req.headers["authorization"];
  const { sourceId } = req.params;
  if (!token) return res.status(400).json({ message: "Authorization header missing" });
  if (!sourceId) return res.status(400).json({ message: "sourceId missing in URL" });
  try {
    const response = await axios.delete(
      `http://localhost:8000/v1/sources/${sourceId}`,
      {
        headers: {
          Authorization: token,
          Accept: "application/json",
        },
      }
    );
    res.status(response.status).json(response.data);
  } catch (error) {
    res.status(500).json({
      message: "Failed to delete source",
      error: error?.response?.data || error.message,
    });
  }
});

// List destinations
app.get("/proxy/destinations", async (req, res) => {
  const token = req.headers["authorization"];
  if (!token) return res.status(400).json({ message: "Authorization header missing" });
  try {
    const response = await axios.get(
      "http://localhost:8000/api/public/v1/destinations", // Changed
      {
        headers: {
          Authorization: token,
          Accept: "application/json",
        },
      }
    );
    res.json(response.data);
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch destinations",
      error: error?.response?.data || error.message,
    });
  }
});

// Delete a destination
app.delete("/proxy/destinations/:destinationId", async (req, res) => {
  const token = req.headers["authorization"];
  const { destinationId } = req.params;
  if (!token) return res.status(400).json({ message: "Authorization header missing" });
  if (!destinationId) return res.status(400).json({ message: "destinationId missing in URL" });
  try {
    const response = await axios.delete(
      `http://localhost:8000/v1/destinations/${destinationId}`,
      {
        headers: {
          Authorization: token,
          Accept: "application/json",
        },
      }
    );
    res.status(response.status).json(response.data);
  } catch (error) {
    res.status(500).json({
      message: "Failed to delete destination",
      error: error?.response?.data || error.message,
    });
  }
});

  console.log("Proxy server started on port 5000")
app.listen(5000, () => {
  console.log("Proxy server running on http://localhost:5000");
});
app.get("/proxy/connection-catalog/:connectionId", async (req, res) => {
  const token = req.headers["authorization"];
  const { connectionId } = req.params;

  if (!token) return res.status(400).json({ message: "Authorization header missing" });

  try {
    const response = await axios.get(
      `http://localhost:8000/v1/connections/${connectionId}`,
      {
        headers: {
          Authorization: token,
          Accept: "application/json",
        },
      }
    );

    const streams = response.data.syncCatalog?.streams || [];
    const result = streams.map((s) => ({
      name: s.stream.name,
      selected: s.config?.selected || false,
    }));

    res.json({ streams: result });
  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch connection catalog",
      error: error?.response?.data || error.message,
    });
  }
});
