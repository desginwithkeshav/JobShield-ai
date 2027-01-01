export const FIRESTORE_RULES_CONTENT = `rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {

    // Helper functions
    function isSignedIn() {
      return request.auth != null;
    }

    function isOwner(uid) {
      return isSignedIn() && request.auth.uid == uid;
    }

    // Update this list to match ADMIN_EMAILS in src/lib/firebase.ts,
    // or switch to Firebase Auth custom claims (request.auth.token.admin == true)
    // for larger production teams.
    function isAdmin() {
      return isSignedIn()
        && request.auth.token.email_verified == true
        && request.auth.token.email in [
          'jhadharmendra7777@gmail.com'
        ];
    }

    function isValidRiskScore(score) {
      return score is number && score >= 0 && score <= 100;
    }

    // User profile document
    // - Normal users can read/create/update their own profile, but cannot change status or role.
    // - Verified admins can read, list, update (suspend/activate), and delete any user profile.
    match /users/{uid} {
      allow read: if isOwner(uid) || isAdmin();

      allow create: if isOwner(uid)
        && request.resource.data.keys().hasOnly([
          'uid', 'email', 'displayName', 'photoURL', 'role', 'status',
          'provider', 'createdAt', 'joinedAt', 'lastLoginAt', 'updatedAt'
        ])
        && request.resource.data.uid == uid
        && request.resource.data.status == 'active'
        && request.resource.data.role == (isAdmin() ? 'admin' : 'user');

      allow update: if isAdmin() || (
        isOwner(uid)
        && request.resource.data.keys().hasOnly([
          'uid', 'email', 'displayName', 'photoURL', 'role', 'status',
          'provider', 'createdAt', 'joinedAt', 'lastLoginAt', 'updatedAt'
        ])
        && request.resource.data.uid == uid
        && (
          !('status' in resource.data)
            ? request.resource.data.status == 'active'
            : request.resource.data.status == resource.data.status
        )
        && (
          !('role' in resource.data)
            ? request.resource.data.role == (isAdmin() ? 'admin' : 'user')
            : request.resource.data.role == resource.data.role
        )
        && (!('createdAt' in resource.data) || request.resource.data.createdAt == resource.data.createdAt)
      );

      allow delete: if isOwner(uid) || isAdmin();

      // Private per-user scan history (owner access + admin read/delete for account cleanup)
      match /scans/{scanId} {
        allow read: if isOwner(uid) || isAdmin();
        allow create, update: if isOwner(uid)
          && request.resource.data.id is string
          && request.resource.data.title is string
          && request.resource.data.title.size() <= 240
          && request.resource.data.type in ['message', 'document', 'url']
          && isValidRiskScore(request.resource.data.riskScore)
          && request.resource.data.riskLevel in ['Low', 'Medium', 'High', 'Critical'];
        allow delete: if isOwner(uid) || isAdmin();
      }
    }

    // Anonymized community scam pattern submissions
    match /flaggedPatterns/{patternId} {
      // Approved alerts are readable by anyone for Dashboard Trending Scam Alerts.
      // Pending and rejected records are strictly admin-only.
      allow read: if resource.data.status == 'approved' || isAdmin();

      // Any authenticated user may submit an anonymized pattern for review.
      // Raw messages, phone numbers, and uploaded files are disallowed via key allowlist.
      allow create: if isSignedIn()
        && request.resource.data.keys().hasOnly([
          'id',
          'category',
          'suspiciousDomain',
          'emailDomain',
          'riskScore',
          'riskLevel',
          'warningTags',
          'summaryNote',
          'status',
          'submittedByUid',
          'submittedAt'
        ])
        && request.resource.data.submittedByUid == request.auth.uid
        && request.resource.data.status == 'pending'
        && request.resource.data.category is string
        && request.resource.data.category.size() > 0
        && request.resource.data.category.size() <= 120
        && request.resource.data.suspiciousDomain is string
        && request.resource.data.suspiciousDomain.size() <= 180
        && isValidRiskScore(request.resource.data.riskScore)
        && request.resource.data.riskLevel in ['High', 'Critical']
        && request.resource.data.warningTags is list
        && request.resource.data.warningTags.size() <= 12
        && request.resource.data.summaryNote is string
        && request.resource.data.summaryNote.size() <= 400;

      // Only verified admins can approve, reject, or delete flagged patterns.
      allow update: if isAdmin()
        && request.resource.data.status in ['pending', 'approved', 'rejected']
        && request.resource.data.submittedByUid == resource.data.submittedByUid;
      allow delete: if isAdmin();
    }

    // Default deny everything else
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
`;
