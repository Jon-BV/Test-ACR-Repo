// Sample for containerApp Container Registry
require('dotenv').config(); // Load environment variables from .env file
const express = require('express');
const { Octokit } = require('@octokit/rest');

const app = express();
const port = 3000;

// Middleware to parse JSON requests
app.use(express.json());

// Initialize Octokit with your GitHub Personal Access Token
const octokit = new Octokit({
  auth: process.env.GITHUB_TOKEN, // Store your token in a .env file
});

// Route to handle committing to a branch
app.post('/commit', async (req, res) => {
  const { owner, repo, branch, path, message, content } = req.body;

  try {
    // 1. Get the latest commit SHA of the target branch
    const { data: { object: { sha: baseSha } } } = await octokit.git.getRef({
      owner,
      repo,
      ref: `heads/${branch}`,
    });

    // 2. Get the tree SHA of the latest commit
    const { data: { tree: { sha: baseTreeSha } } } = await octokit.git.getCommit({
      owner,
      repo,
      commit_sha: baseSha,
    });

    // 3. Create a new blob for the file content
    const { data: { sha: blobSha } } = await octokit.git.createBlob({
      owner,
      repo,
      content: Buffer.from(content).toString('base64'), // Content should be base64 encoded
      encoding: 'base64',
    });

    // 4. Create a new tree with the updated file
    const { data: { sha: newTreeSha } } = await octokit.git.createTree({
      owner,
      repo,
      tree: [{
        path,
        mode: '100644', // File mode
        type: 'blob',
        sha: blobSha,
      }],
      base_tree: baseTreeSha,
    });

    // 5. Create a new commit
    const { data: { sha: newCommitSha } } = await octokit.git.createCommit({
      owner,
      repo,
      message,
      tree: newTreeSha,
      parents: [baseSha],
    });

    // 6. Update the branch reference to point to the new commit
    await octokit.git.updateRef({
      owner,
      repo,
      ref: `heads/${branch}`,
      sha: newCommitSha,
    });

    res.status(200).json({ message: 'Commit successful', commitSha: newCommitSha });
  } catch (error) {
    console.error('Error committing to GitHub:', error);
    res.status(500).json({ error: 'Failed to commit to GitHub', details: error.message });
  }
});

app.listen(port, () => {
  console.log(`GitHub Commit App listening at http://localhost:${port}`);
});