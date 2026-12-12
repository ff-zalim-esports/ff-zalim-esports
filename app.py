
import os
import re
import sqlite3
import secrets
import random
import uuid
from datetime import datetime
from functools import wraps

from flask import (
    Flask, request, jsonify, session, send_from_directory
)
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename


BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "users.db")
UPLOAD_DIR = os.path.join(BASE_DIR, "uploads")
SECRET_FILE = os.path.join(BASE_DIR, ".secret_key")

os.makedirs(UPLOAD_DIR, exist_ok=True)

# Keep the session key stable between server restarts.
if os.path.exists(SECRET_FILE):
    with open(SECRET_FILE, "r", encoding="utf-8") as file:
        SECRET_KEY = file.read().strip()
else:
    SECRET_KEY = secrets.token_hex(32)
    with open(SECRET_FILE, "w", encoding="utf-8") as file:
        file.write(SECRET_KEY)

app = Flask(__name__)
app.secret_key = SECRET_KEY
app.config["MAX_CONTENT_LENGTH"] = 3 * 1024 * 1024
app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
app.config["SESSION_COOKIE_SECURE"] = False

CORS(
    app,
    origins=[
        "http://127.0.0.1:8000",
        "http://localhost:8000"
    ],
    supports_credentials=True
)

ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg", "webp"}


def get_db():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def init_db():
    connection = get_db()
    cursor = connection.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            mobile TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            player_name TEXT DEFAULT '',
            date_of_birth TEXT DEFAULT '',
            profile_photo TEXT DEFAULT '',
            created_at TEXT NOT NULL
        )
    """)

    # Add missing columns if an older database already exists.
    existing_columns = {
        row["name"] for row in cursor.execute("PRAGMA table_info(users)")
    }

    required_columns = {
        "player_name": "TEXT DEFAULT ''",
        "date_of_birth": "TEXT DEFAULT ''",
        "profile_photo": "TEXT DEFAULT ''"
    }

    for column, definition in required_columns.items():
        if column not in existing_columns:
            cursor.execute(
                f"ALTER TABLE users ADD COLUMN {column} {definition}"
            )

    connection.commit()
    connection.close()


def response(message, success=False, **extra):
    data = {"success": success, "message": message}
    data.update(extra)
    return jsonify(data)


def valid_mobile(mobile):
    return bool(re.fullmatch(r"[6-9][0-9]{9}", mobile))


def login_required(function):
    @wraps(function)
    def wrapper(*args, **kwargs):
        if "user_id" not in session:
            return response("Please login first.", False), 401
        return function(*args, **kwargs)
    return wrapper


def get_current_user():
    connection = get_db()
    user = connection.execute(
        "SELECT id, mobile, player_name, date_of_birth, profile_photo, created_at "
        "FROM users WHERE id = ?",
        (session["user_id"],)
    ).fetchone()
    connection.close()
    return user


def user_data(user):
    if not user:
        return None

    photo = user["profile_photo"] or ""

    return {
        "id": user["id"],
        "mobile": user["mobile"],
        "player_name": user["player_name"] or "",
        "date_of_birth": user["date_of_birth"] or "",
        "profile_photo": photo,
        "profile_complete": bool(user["player_name"])
    }


def verify_captcha(data):
    answer = str(data.get("captcha_answer", "")).strip()

    expected = session.get("captcha_answer")

    # A challenge is valid only once.
    session.pop("captcha_answer", None)

    if expected is None or answer != str(expected):
        return False

    return True


@app.route("/", methods=["GET"])
def home():
    return jsonify({
        "success": True,
        "message": "FF Zalim eSPORTS backend is running."
    })


@app.route("/api/health", methods=["GET"])
def health():
    return response("Backend is working.", True)


@app.route("/api/captcha", methods=["GET"])
def captcha():
    first = random.randint(1, 9)
    second = random.randint(1, 9)

    session["captcha_answer"] = first + second

    return jsonify({
        "success": True,
        "question": f"{first} + {second} = ?"
    })


@app.route("/api/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}

    mobile = str(data.get("mobile", "")).strip()
    password = str(data.get("password", ""))
    confirm_password = str(data.get("confirm_password", ""))

    if not valid_mobile(mobile):
        return response("Enter a valid 10-digit Indian mobile number.")

    if len(password) < 6:
        return response("Password must be at least 6 characters.")

    if password != confirm_password:
        return response("Passwords do not match.")

    if not verify_captcha(data):
        return response("CAPTCHA answer is incorrect. Try again.")

    connection = get_db()

    existing = connection.execute(
        "SELECT id FROM users WHERE mobile = ?", (mobile,)
    ).fetchone()

    if existing:
        connection.close()
        return response("This mobile number is already registered.")

    password_hash = generate_password_hash(password)

    cursor = connection.execute("""
        INSERT INTO users (
            mobile, password_hash, player_name,
            date_of_birth, profile_photo, created_at
        )
        VALUES (?, ?, '', '', '', ?)
    """, (
        mobile,
        password_hash,
        datetime.now().isoformat(timespec="seconds")
    ))

    connection.commit()
    user_id = cursor.lastrowid
    connection.close()

    session.clear()
    session["user_id"] = user_id

    return response(
        "Registration successful.",
        True,
        user={
            "id": user_id,
            "mobile": mobile,
            "player_name": "",
            "date_of_birth": "",
            "profile_photo": "",
            "profile_complete": False
        }
    )


@app.route("/api/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}

    mobile = str(data.get("mobile", "")).strip()
    password = str(data.get("password", ""))

    if not valid_mobile(mobile):
        return response("Enter a valid 10-digit mobile number.")

    if not password:
        return response("Enter your password.")

    if not verify_captcha(data):
        return response("CAPTCHA answer is incorrect. Try again.")

    connection = get_db()

    user = connection.execute(
        "SELECT * FROM users WHERE mobile = ?", (mobile,)
    ).fetchone()

    connection.close()

    if not user or not check_password_hash(
        user["password_hash"], password
    ):
        return response("Incorrect mobile number or password.")

    session.clear()
    session["user_id"] = user["id"]

    return response(
        "Login successful.",
        True,
        user=user_data(user)
    )


@app.route("/api/me", methods=["GET"])
@login_required
def me():
    user = get_current_user()

    if not user:
        session.clear()
        return response("User account not found. Please register again."), 404

    return response("User details loaded.", True, user=user_data(user))


@app.route("/api/profile", methods=["POST"])
@login_required
def update_profile():
    player_name = request.form.get("player_name", "").strip()
    date_of_birth = request.form.get("date_of_birth", "").strip()
    photo = request.files.get("profile_photo")

    if not player_name:
        return response("Player Name is required.")

    if len(player_name) > 30:
        return response("Player Name must be 30 characters or less.")

    if date_of_birth:
        try:
            dob = datetime.strptime(date_of_birth, "%Y-%m-%d").date()

            if dob > datetime.now().date():
                return response("Date of Birth cannot be in the future.")

        except ValueError:
            return response("Invalid Date of Birth.")

    filename = None

    if photo and photo.filename:
        original_name = secure_filename(photo.filename)
        extension = original_name.rsplit(".", 1)[-1].lower()

        if "." not in original_name or extension not in ALLOWED_EXTENSIONS:
            return response("Only JPG, JPEG, PNG and WEBP photos are allowed.")

        filename = f"{uuid.uuid4().hex}.{extension}"
        photo.save(os.path.join(UPLOAD_DIR, filename))

    connection = get_db()

    if filename:
        connection.execute("""
            UPDATE users
            SET player_name = ?, date_of_birth = ?, profile_photo = ?
            WHERE id = ?
        """, (
            player_name,
            date_of_birth,
            filename,
            session["user_id"]
        ))
    else:
        connection.execute("""
            UPDATE users
            SET player_name = ?, date_of_birth = ?
            WHERE id = ?
        """, (
            player_name,
            date_of_birth,
            session["user_id"]
        ))

    connection.commit()
    connection.close()

    user = get_current_user()

    return response(
        "Profile saved successfully.",
        True,
        user=user_data(user)
    )


@app.route("/uploads/<filename>", methods=["GET"])
def uploaded_file(filename):
    return send_from_directory(UPLOAD_DIR, filename)


@app.route("/api/dashboard", methods=["GET"])
@login_required
def dashboard():
    user = get_current_user()

    if not user:
        session.clear()
        return response("Please login again."), 401

    # These are non-cash display values.
    # Booking statistics can be connected when a safe booking system exists.
    return response(
        "Dashboard loaded.",
        True,
        user=user_data(user),
        stats={
            "matches_booked": 0,
            "points": 0
        }
    )


@app.route("/api/logout", methods=["POST"])
def logout():
    session.clear()
    return response("Logged out successfully.", True)


@app.errorhandler(413)
def file_too_large(error):
    return response("Photo size must be 3 MB or less."), 413


@app.errorhandler(404)
def not_found(error):
    return response("API route not found."), 404


@app.errorhandler(500)
def server_error(error):
    return response("Internal server error. Check the VS Code terminal."), 500


init_db()


if __name__ == "__main__":
    print("------------------------------------")
    print(" FF ZALIM eSPORTS BACKEND")
    print(" http://127.0.0.1:5000")
    print("------------------------------------")

    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True
    )
