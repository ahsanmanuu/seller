const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

async function testUpdate() {
  const { data: { users } } = await supabase.auth.admin.listUsers();
  const testUser = users.find(u => u.email === 'priya@artisancrafts.in');
  console.log('Found user:', testUser.id, testUser.email);

  const start = Date.now();
  const { data, error } = await supabase.auth.admin.updateUserById(testUser.id, {
    password: 'NewVerifiedPassword123!',
    user_metadata: {
      password_last_updated_at: new Date().toISOString()
    }
  });

  console.log('Update took:', Date.now() - start, 'ms');
  if (error) {
    console.error('Update error:', error);
  } else {
    console.log('Success! Updated user:', data.user.id, data.user.updated_at);
  }
}

testUpdate();

