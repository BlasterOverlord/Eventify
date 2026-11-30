import mongoose from "mongoose";
import dotenv from "dotenv";
import CertificateService from "./src/services/certificateService.js";
import Certificate from "./src/model/certificate.model.js";
import Registration from "./src/model/registration.model.js";
import User from "./src/model/user.model.js";
import Event from "./src/model/event.model.js";
import Club from "./src/model/club.model.js";
import Role from "./src/model/roles.model.js";

dotenv.config();

const certificateService = new CertificateService();

async function testCertificateGeneration() {
  let testUser;
  let testClub;
  let testEvent;
  let testRegistration;
  let certificate;

  try {
    const mongoUri = process.env.MONGO_URI ?? process.env.MONGODB_URI;
    if (!mongoUri) {
      throw new Error("Set MONGO_URI in the backend .env file before running this test.");
    }

    await mongoose.connect(mongoUri);
    console.log("Connected to MongoDB");
    console.log("Testing certificate generation...");

    // Create test data
    const testId = `${Date.now()}-${process.pid}`;
    let studentRole = await Role.findOne({ name: "Student" });
    if (!studentRole) {
      studentRole = await new Role({ name: "Student", level: 0 }).save();
    }

    testUser = new User({
      name: "John Doe",
      email: `john.doe.${testId}@test.com`,
      password: "test-password",
      role: studentRole._id,
    });
    await testUser.save();
    console.log("Created test user:", testUser.name);

    testClub = new Club({
      name: `Test Club ${testId}`,
      description: "A test club for certificate generation",
      userId: testUser._id,
      admins: [],
    });
    await testClub.save();
    console.log("Created test club:", testClub.name);

    testEvent = new Event({
      title: `Test Event for Certificate ${testId}`,
      description: "A test event to verify certificate generation",
      date: new Date(),
      time: "14:00",
      location: "Main Auditorium",
      category: "Workshop",
      clubId: testClub._id,
      userId: testUser._id,
      registrationDeadline: new Date(Date.now() + 24 * 60 * 60 * 1000),
      maxAttendees: 50,
    });
    await testEvent.save();
    console.log("Created test event:", testEvent.title);

    testRegistration = new Registration({
      userId: testUser._id,
      eventId: testEvent._id,
      clubId: testClub._id,
      status: "attended",
      attendedAt: new Date(),
    });
    await testRegistration.save();
    console.log("Created test registration with attended status");

    // Test certificate generation
    console.log("Generating certificate...");
    certificate = await certificateService.generateCertificate(
      testRegistration._id
    );

    console.log("Certificate generated successfully!");
    console.log("Certificate details:");
    console.log("- Certificate Number:", certificate.certificateNumber);
    console.log("- Participant Name:", certificate.participantName);
    console.log("- Event Title:", certificate.eventTitle);
    console.log("- PDF Path:", certificate.pdfPath);

    // Test certificate retrieval
    const retrievedCertificate = await certificateService.getCertificateById(
      certificate._id
    );
    if (!retrievedCertificate) {
      throw new Error("Certificate retrieval returned no certificate");
    }
    console.log("Certificate retrieval test passed");

    // Test user certificates
    const userCertificates = await certificateService.getCertificatesByUser(
      testUser._id
    );
    console.log("User certificates count:", userCertificates.length);

    // Test event certificates
    const eventCertificates = await certificateService.getCertificatesByEvent(
      testEvent._id
    );
    console.log("Event certificates count:", eventCertificates.length);
    if (userCertificates.length !== 1 || eventCertificates.length !== 1) {
      throw new Error("Certificate list retrieval returned an unexpected count");
    }

    console.log("\n✅ All certificate tests passed!");
    console.log(
      "\nCertificate file should be available at:",
      certificateService.getCertificateFilePath(certificate.pdfPath)
    );
  } catch (error) {
    console.error("❌ Certificate test failed:", error.message);
    console.error(error.stack);
    process.exitCode = 1;
  } finally {
    try {
      if (certificate) {
        await Certificate.deleteOne({ _id: certificate._id });
      }
      if (testRegistration) await testRegistration.deleteOne();
      if (testEvent) await testEvent.deleteOne();
      if (testClub) await testClub.deleteOne();
      if (testUser) await testUser.deleteOne();
    } catch (error) {
      console.error("❌ Failed to clean up certificate test data:", error.message);
      process.exitCode = 1;
    } finally {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.connection.close();
        console.log("MongoDB connection closed");
      }
    }
  }
}

await testCertificateGeneration();
