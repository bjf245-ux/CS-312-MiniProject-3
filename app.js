require("dotenv").config();
const express = require("express");
const session = require("express-session");
const { Pool } = require("pg");

const app = express();

// Connects the app to PostgreSQL
const pool = new Pool({
  user: "postgres",
  host: "localhost",
  database: "BlogDB",
  password: process.env.DB_PASSWORD,
  port: 5432
});

// Uses EJS pages
app.set("view engine", "ejs");

// Reads form data
app.use(express.urlencoded({ extended: true }));

// Uses files from the public folder
app.use(express.static("public"));

// Keeps track of signed-in users
app.use(session({
  secret: "blog secret",
  resave: false,
  saveUninitialized: false
}));

// Shows all posts
app.get("/", async function(req, res) {
  let result = await pool.query(
    "SELECT * FROM blogs ORDER BY date_created DESC"
  );

  res.render("index", {
    posts: result.rows,
    user: req.session.user
  });
});

// Shows signup page
app.get("/signup", function(req, res) {
  res.render("signup", { message: "" });
});

// Creates a new account
app.post("/signup", async function(req, res) {
  let userId = req.body.user_id;
  let password = req.body.password;
  let name = req.body.name;

  let check = await pool.query(
    "SELECT * FROM users WHERE user_id = $1",
    [userId]
  );

  if (check.rows.length > 0) {
    res.render("signup", {
      message: "That user ID is already taken."
    });
    return;
  }

  await pool.query(
    "INSERT INTO users (user_id, password, name) VALUES ($1, $2, $3)",
    [userId, password, name]
  );

  res.redirect("/signin");
});

// Shows sign-in page
app.get("/signin", function(req, res) {
  res.render("signin", { message: "" });
});

// Signs a user in
app.post("/signin", async function(req, res) {
  let userId = req.body.user_id;
  let password = req.body.password;

  let result = await pool.query(
    "SELECT * FROM users WHERE user_id = $1 AND password = $2",
    [userId, password]
  );

  if (result.rows.length === 0) {
    res.render("signin", {
      message: "Wrong user ID or password."
    });
    return;
  }

  req.session.user = result.rows[0];
  res.redirect("/");
});

// Signs out
app.get("/logout", function(req, res) {
  req.session.destroy();
  res.redirect("/signin");
});

// Adds a post
app.post("/add", async function(req, res) {
  if (!req.session.user) {
    res.redirect("/signin");
    return;
  }

  await pool.query(
    "INSERT INTO blogs (creator_name, creator_user_id, title, body, date_created) VALUES ($1, $2, $3, $4, NOW())",
    [
      req.session.user.name,
      req.session.user.user_id,
      req.body.title,
      req.body.body
    ]
  );

  res.redirect("/");
});

// Opens the edit page
app.get("/edit/:id", async function(req, res) {
  if (!req.session.user) {
    res.redirect("/signin");
    return;
  }

  let result = await pool.query(
    "SELECT * FROM blogs WHERE blog_id = $1",
    [req.params.id]
  );

  let post = result.rows[0];

  // Stops users from editing someone else's post
  if (!post || post.creator_user_id !== req.session.user.user_id) {
    res.redirect("/");
    return;
  }

  res.render("edit", { post: post });
});

// Saves edited post
app.post("/edit/:id", async function(req, res) {
  if (!req.session.user) {
    res.redirect("/signin");
    return;
  }

  await pool.query(
    "UPDATE blogs SET title = $1, body = $2 WHERE blog_id = $3 AND creator_user_id = $4",
    [
      req.body.title,
      req.body.body,
      req.params.id,
      req.session.user.user_id
    ]
  );

  res.redirect("/");
});

// Deletes a post
app.post("/delete/:id", async function(req, res) {
  if (!req.session.user) {
    res.redirect("/signin");
    return;
  }

  await pool.query(
    "DELETE FROM blogs WHERE blog_id = $1 AND creator_user_id = $2",
    [req.params.id, req.session.user.user_id]
  );

  res.redirect("/");
});

// Starts the server
app.listen(3000, function() {
  console.log("Server started on http://localhost:3000");
});