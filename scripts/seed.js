require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./src/models/User');
const config = require('./src/config');
const { ROLES } = require('./src/utils/constants');

const SEED_USERS = [
  {
    name: 'System Admin',
    email: 'admin@vcoffice.local',
    password: 'admin123',
    role: ROLES.ADMIN,
    phone: '',
  },
  {
    name: 'VC Office Staff',
    email: 'vcoffice@vcoffice.local',
    password: 'vcoffice123',
    role: ROLES.VC_OFFICE,
    phone: process.env.VC_OFFICE_PHONE || '',
  },
  {
    name: 'Security Officer',
    email: 'security@vcoffice.local',
    password: 'security123',
    role: ROLES.SECURITY,
    phone: process.env.SECURITY_PHONE || '',
  },
];

async function seed() {
  await mongoose.connect(config.mongoUri);

  for (const userData of SEED_USERS) {
    const exists = await User.findOne({ email: userData.email });
    if (exists) {
      console.log(`Skipped (exists): ${userData.email}`);
      continue;
    }
    await User.create(userData);
    console.log(`Created: ${userData.email} (${userData.role})`);
  }

  console.log('\nSeed complete. Change default passwords in production.');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
