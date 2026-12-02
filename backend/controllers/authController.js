const { User, Student, Behavior } = require('../models');
const { createToken } = require('../middleware/auth');
const {
  newToken,
  newResetCode,
  hashResetCode,
  sameHash,
  RESET_CODE_TTL_MS,
  MAX_RESET_ATTEMPTS
} = require('../utils/tokens');
const { sendVerificationEmail, sendPasswordResetEmail, apiBaseFrom } = require('../utils/email');

// set REQUIRE_EMAIL_VERIFICATION=true in .env if we want to block login
// until the user clicks the link in their verification email
const requireVerification = () => process.env.REQUIRE_EMAIL_VERIFICATION === 'true';

// we send the same reply whether the email exists or not, so nobody can use
// these endpoints to figure out who has an account
const GENERIC_EMAIL_REPLY = 'If that email belongs to an account, a message has been sent to it';

// POST /api/auth/login
//   takes:   { "login": "jrivera", "password": "Password123!" }
//   returns: 200 { token, user }  |  401 { error } wrong login/pw  |  400 { error } missing fields
//            403 { error } if REQUIRE_EMAIL_VERIFICATION=true and they haven't verified yet
//   db:      User.findOne({ login }) (including the password hash), then bcrypt.compare
exports.login = async (req, res, next) => {
  try {
    const { login, password } = req.body || {};

    if (!login || !password) {
      return res.status(400).json({ error: 'login and password are required' });
    }

    // the String() is important: without it someone could send {"login": {"$ne": null}}
    // and mongo would treat it as a query operator instead of a username (nosql injection).
    // logins are stored lowercase so we lowercase here too.
    // password is hidden by default (select: false) so we have to ask for it
    const user = await User.findOne({ login: String(login).trim().toLowerCase() }).select('+password');

    // same error whether the username or the password was wrong, so it doesn't
    // give away which usernames actually exist
    if (!user || !(await user.checkPassword(String(password)))) {
      return res.status(401).json({ error: 'Invalid login or password' });
    }

    if (requireVerification() && !user.isVerified) {
      return res.status(403).json({ error: 'Please verify your email address before logging in' });
    }

    res.status(200).json({ token: createToken(user), user });
  } catch (err) {
    next(err);
  }
};

// GET /api/auth/me   (needs a token)
//   returns: 200 user  |  401 { error }  |  404 { error }
//   lets the web/mobile app turn a saved token back into "who's logged in" on reload
//   db:      User.findById
exports.me = async (req, res, next) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.status(200).json(user);
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/verify-email   takes: { email, code }
//   returns: 200 { message }  |  400 { error }
//   db:      User.findOne({ verificationToken }), then set isVerified: true
exports.verifyEmail = async (req, res, next) => {
  try {
    const {email, code} = req.body || {};
    if (!email || !code) return res.status(400).json({ error: 'email and code is required' });

    const user = await User.findOne({ email: String(email).trim().toLowerCase() })
      .select('+verificationToken');
    if (!user) {
      return res.status(400).json({ error: 'This verification link is invalid or was already used' });
    }

    if (!sameHash(hashResetCode(user._id, code), user.verificationToken)) {
      return res.status(400).json({ error: 'Code is incorrect. Please try again'});
    }

    user.isVerified = true;
    user.verificationToken = null;
    await user.save();

    res.status(200).json({ 
      token: createToken(user),
      user: user,
      message: 'Email verified. You can log in now.'
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/resend-verification   takes: { email }
//   returns: 200 { message }  (always, see GENERIC_EMAIL_REPLY above)
//   db:      User.findOne({ email }), then save a new verificationToken
exports.resendVerification = async (req, res, next) => {
  try {
    const { email } = req.body || {};
    if (!email) return res.status(400).json({ error: 'email is required' });

    const user = await User.findOne({ email: String(email).trim().toLowerCase() });
    if (user && !user.isVerified) {
      const code = newResetCode();
      user.verificationToken = hashResetCode(user._id, code);
      await user.save();
      await sendVerificationEmail(user, code);

      // const token = newToken();
      // user.verificationToken = token;
      // await user.save();
      // await sendVerificationEmail(user, token, apiBaseFrom(req));
    }

    res.status(200).json({ message: GENERIC_EMAIL_REPLY });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/forgot-password   (step 1 of forgot password)
//   takes:   { email }
//   returns: 200 { message }  (always the same, see GENERIC_EMAIL_REPLY above)
//   db:      User.findOne({ email }), then save a HASHED 6 digit code + expiry (15 min),
//            then email the code. asking again replaces the old code
exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body || {};
    if (!email) return res.status(400).json({ error: 'email is required' });

    const user = await User.findOne({ email: String(email).trim().toLowerCase() });
    if (user) {
      const code = newResetCode();
      user.resetPasswordToken = hashResetCode(user._id, code);
      user.resetPasswordExpires = new Date(Date.now() + RESET_CODE_TTL_MS);
      user.resetPasswordAttempts = 0;
      await user.save();
      await sendPasswordResetEmail(user, code);
    }

    res.status(200).json({ message: GENERIC_EMAIL_REPLY });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/reset-password   (step 2 of forgot password)
//   takes:   { email, code, password }   code = the 6 digits from the email
//   returns: 200 { message }  |  400 { error } wrong/expired code, short password, missing fields
//   db:      User.findOne({ email }) with the hidden reset fields, compare hash(code),
//            then save the new (hashed) password and clear the code
exports.resetPassword = async (req, res, next) => {
  try {
    const { email, code, password } = req.body || {};
    const BAD_CODE = 'That code is incorrect or has expired. Request a new one if you need to.';

    if (!email || !code || !password) {
      return res.status(400).json({ error: 'email, code, and password are required' });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ error: 'password must be at least 8 characters' });
    }

    const user = await User.findOne({ email: String(email).trim().toLowerCase() })
      .select('+resetPasswordToken +resetPasswordExpires +resetPasswordAttempts');

    // no account, no code requested, or the code expired: same answer for all three
    if (!user || !user.resetPasswordToken || !user.resetPasswordExpires || user.resetPasswordExpires <= new Date()) {
      return res.status(400).json({ error: BAD_CODE });
    }

    // too many wrong guesses: kill the code so they have to request a new one
    if ((user.resetPasswordAttempts || 0) >= MAX_RESET_ATTEMPTS) {
      user.resetPasswordToken = null;
      user.resetPasswordExpires = null;
      user.resetPasswordAttempts = 0;
      await user.save();
      return res.status(400).json({ error: 'Too many wrong codes. Request a new code.' });
    }

    if (!sameHash(hashResetCode(user._id, code), user.resetPasswordToken)) {
      user.resetPasswordAttempts = (user.resetPasswordAttempts || 0) + 1;
      await user.save();
      return res.status(400).json({ error: BAD_CODE });
    }

    user.password = String(password); // the User model hashes this on save
    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;
    user.resetPasswordAttempts = 0;
    await user.save();

    res.status(200).json({ message: 'Password updated. You can log in with your new password.' });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/register
//   takes:   { teacher: { firstName, lastName, email, login, password }, student: { ... }, behaviorsList: [...] }
//   returns: 201 { token, user }
exports.register = async (req, res, next) => {
  try {
    const { teacher, student, behaviorsList } = req.body || {};

    const username = teacher?.login || teacher?.Login || teacher?.username || teacher?.Username;
    const password = teacher?.password || teacher?.Password;
    const email = teacher?.email || teacher?.Email;

    if (!teacher || !username || !password || !email) {
      return res.status(400).json({ error: 'Validation Failed: Missing required teacher registration details.' });
    }

    // 2. Prevent duplication conflicts
    const normalizedUsername = String(username).trim().toLowerCase();
    const existingUser = await User.findOne({ login: normalizedUsername });
    if (existingUser) {
      if (existingUser.isVerified) return res.status(400).json({ error: 'Username is already taken' });
      else return res.status(200).json({
        token: createToken(existingUser),
        user: existingUser,
        message: 'Verification required'
      })
    }

    // 3. Save the main Teacher profile
    const newUser = new User({
      firstName: teacher.firstName || teacher.FirstName,
      lastName: teacher.lastName || teacher.LastName,
      email: String(email).trim().toLowerCase(),
      login: normalizedUsername,
      password: String(password), 
      isVerified: false
    });
    await newUser.save();

    //     // 4. SAVE THE STUDENT (Implicitly linked to the teacher via userId)
    // if (student && (student.firstName || student.FirstName || student.studentFirstName)) {
    //   const newStudent = new Student({
    //     firstName: student.firstName || student.FirstName || student.studentFirstName,
    //     lastName: student.lastName || student.LastName || student.studentLastName,
    //     gradeLevel: student.gradeLevel || student.GradeLevel,
    //     notes: student.notes || student.Notes,
    //     userId: newUser._id // Links the student record directly to this teacher's account ID
    //   });
    //   await newStudent.save();
    // }

    // // 5. BATCH SAVE THE TRACKING MATRIX BEHAVIORS
    // if (behaviorsList && behaviorsList.length > 0) {
    //   const behaviorDocs = behaviorsList.map(b => ({
    //     name: b.name || b.Name,
    //     code: b.code || b.Code,
    //     description: b.description || b.Description,
    //     color: b.color || b.Color || '#E4572E',
    //     userId: newUser._id // Links the behavior metric definition directly to this teacher's account ID
    //   }));
    //   await Behavior.insertMany(behaviorDocs);
    // }

    // newUser.password = undefined;

    res.status(201).json({ 
      token: createToken(newUser), 
      user: newUser,
      message: 'Successfully created user!' 
    });
  } catch (err) {
    next(err);
  }
};
