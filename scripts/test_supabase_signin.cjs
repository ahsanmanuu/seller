const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const url = process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_ANON_KEY;

const supabase = createClient(url, anonKey);

async function testSignIn() {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: 'priya@artisancrafts.in',
    password: 'NewVerifiedPassword123!'
  });

  if (error) {
    console.error('Sign in failed:', error);
  } else {
    console.log('Sign in succeeded! User:', data.user.id, data.user.email);
    console.log('Session token issued:', Boolean(data.session?.access_token));
  }
}

testSignIn();

