import mongoose from "mongoose";
import Event from "../model/event.model.js";
import Club from "../model/club.model.js";
import Registration from "../model/registration.model.js";
import Role from "../model/roles.model.js";
import {
  uploadImage,
  deleteImage,
  updateImage,
} from "../services/cloudinaryService.js";

export const createEvent = async (req, res) => {
  try {
    const {
      title,
      description,
      date,
      time,
      location,
      category,
      maxAttendees,
      registrationDeadline,
    } = req.body;

    const userId = req.user._id;
    const { clubId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(clubId)) {
      return res.status(400).json({ message: "Invalid club ID" });
    }
    const role = await Role.findById(req.user.role);

    if (!role.permissions.canCreateEvents) {
      return res.status(403).json({
        message: "You don't have permission to create events",
      });
    }

    const club = await Club.findById(clubId);
    if (!club) {
      return res.status(404).json({ message: "Club not found" });
    }

    const isAdmin = club.admins.some(
      (adminId) => adminId.toString() === userId.toString()
    );

    if (!isAdmin) {
      return res.status(403).json({
        message: "Only club admins can create events",
      });
    }

    // Check for schedule collision - prevent booking same location at same time
    const eventDate = new Date(date);
    const eventTime = time;

    // Find events at the same location on the same date
    const conflictingEvents = await Event.find({
      location: location,
      date: {
        $gte: new Date(
          eventDate.getFullYear(),
          eventDate.getMonth(),
          eventDate.getDate()
        ),
        $lt: new Date(
          eventDate.getFullYear(),
          eventDate.getMonth(),
          eventDate.getDate() + 1
        ),
      },
      isActive: true,
      _id: { $ne: req.body.eventId }, // Exclude current event if editing
    });

    // Check for time conflicts (assuming events last 2 hours by default)
    const hasConflict = conflictingEvents.some((existingEvent) => {
      const existingTime = existingEvent.time;
      const existingHour = parseInt(existingTime.split(":")[0]);
      const newHour = parseInt(eventTime.split(":")[0]);

      // Check if times overlap (events are assumed to last 2 hours)
      return Math.abs(existingHour - newHour) < 2;
    });

    if (hasConflict) {
      return res.status(400).json({
        message:
          "This location is already booked for the selected time. Please choose a different time or location.",
      });
    }

    // Handle image upload if provided
    let imageData = null;
    if (req.file) {
      console.log(
        "File received:",
        req.file.originalname,
        req.file.size,
        req.file.mimetype
      );
      try {
        imageData = await uploadImage(req.file, "eventify/events");
        console.log("Image uploaded successfully:", imageData);
      } catch (error) {
        console.error("Image upload error:", error);
        return res.status(400).json({ message: "Failed to upload image" });
      }
    } else {
      console.log("No file received in request");
    }

    const event = new Event({
      title,
      description,
      date,
      time,
      location,
      category,
      image: imageData,
      maxAttendees,
      registrationDeadline,
      clubId,
      userId,
      admins: [userId],
    });

    await event.save();

    club.events.push(event._id);
    await club.save();

    res.status(201).json({
      message: "Event created successfully",
      event,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

export const getAllEvents = async (req, res) => {
  try {
    const { page = 1, limit = 10, category, search } = req.query;
    const query = { isActive: true };
    console.log(query);

    if (category) {
      query.category = category;
    }

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
      ];
    }

    const events = await Event.find(query)
      .populate("clubId", "name")
      .populate("userId", "name email")
      .populate("admins", "name email")
      .sort({ date: 1, time: 1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Event.countDocuments(query);

    res.status(200).json({
      events,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

export const getEventById = async (req, res) => {
  try {
    const { eventId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      return res.status(400).json({ message: "Invalid event ID" });
    }

    const event = await Event.findById(eventId)
      .populate("clubId", "name description")
      .populate("userId", "name email")
      .populate("admins", "name email")
      .populate("attendees", "name email");

    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    const registrationCount = await Registration.countDocuments({
      eventId,
      status: { $in: ["registered", "attended"] },
    });

    res.status(200).json({
      event,
      registrationCount,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

export const updateEvent = async (req, res) => {
  try {
    const { eventId } = req.params;
    const updateData = req.body;

    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      return res.status(400).json({ message: "Invalid event ID" });
    }

    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }
    const role = await Role.findById(req.user.role);
    if (!role.permissions.canEditEvents) {
      return res.status(403).json({
        message: "You don't have permission to edit events",
      });
    }

    const isEventAdmin = event.admins.some(
      (adminId) => adminId.toString() === req.user._id.toString()
    );

    // Check if user is club admin
    const club = await Club.findById(event.clubId);
    const isClubAdmin =
      club &&
      club.admins.some(
        (adminId) => adminId.toString() === req.user._id.toString()
      );

    if (
      !isEventAdmin &&
      !isClubAdmin &&
      event.userId.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        message: "Only event admins or club admins can update event details",
      });
    }

    // Handle image upload if provided
    if (req.file) {
      try {
        const imageData = await updateImage(
          req.file,
          event.image?.public_id,
          "eventify/events"
        );
        updateData.image = imageData;
      } catch {
        return res.status(400).json({ message: "Failed to upload image" });
      }
    }

    const updatedEvent = await Event.findByIdAndUpdate(eventId, updateData, {
      new: true,
      runValidators: true,
    })
      .populate("clubId", "name")
      .populate("userId", "name email")
      .populate("admins", "name email");

    res.status(200).json({
      message: "Event updated successfully",
      event: updatedEvent,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

export const deleteEvent = async (req, res) => {
  try {
    const { eventId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      return res.status(400).json({ message: "Invalid event ID" });
    }

    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }
    const role = await Role.findById(req.user.role);
    if (!role.permissions.canDeleteEvents) {
      return res.status(403).json({
        message: "You don't have permission to delete events",
      });
    }

    // Check if user is club admin
    const club = await Club.findById(event.clubId);
    const isClubAdmin =
      club &&
      club.admins.some(
        (adminId) => adminId.toString() === req.user._id.toString()
      );

    if (event.userId.toString() !== req.user._id.toString() && !isClubAdmin) {
      return res.status(403).json({
        message: "Only the event creator or club admins can delete the event",
      });
    }

    // Delete image from Cloudinary if exists
    if (event.image?.public_id) {
      try {
        await deleteImage(event.image.public_id);
      } catch (error) {
        console.error("Failed to delete image from Cloudinary:", error);
      }
    }

    await Registration.deleteMany({ eventId });

    await Club.findByIdAndUpdate(event.clubId, {
      $pull: { events: eventId },
    });

    await Event.findByIdAndDelete(eventId);

    res.status(200).json({ message: "Event deleted successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

export const getEventsByClub = async (req, res) => {
  try {
    const { clubId } = req.params;
    const { page = 1, limit = 10 } = req.query;

    if (!mongoose.Types.ObjectId.isValid(clubId)) {
      return res.status(400).json({ message: "Invalid club ID" });
    }

    const club = await Club.findById(clubId);
    if (!club) {
      return res.status(404).json({ message: "Club not found" });
    }

    const events = await Event.find({ clubId, isActive: true })
      .populate("userId", "name email")
      .populate("attendees", "name email")
      .sort({ date: 1, time: 1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Event.countDocuments({ clubId, isActive: true });

    res.status(200).json({
      events,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

export const getAdminEvents = async (req, res) => {
  try {
    const userId = req.user._id;
    const { page = 1, limit = 10, status = "all" } = req.query;

    // First, get all clubs where the user is an admin
    const userClubs = await Club.find({ admins: userId }).select("_id");
    const clubIds = userClubs.map((club) => club._id);

    // Build query to include events where user is admin OR events from clubs where user is admin
    const query = {
      $or: [
        { admins: userId }, // Events where user is directly an admin
        { clubId: { $in: clubIds } }, // Events from clubs where user is admin
      ],
    };

    if (status === "active") {
      query.isActive = true;
      query.registrationDeadline = { $gte: new Date() };
    } else if (status === "inactive") {
      query.isActive = false;
    } else if (status === "past") {
      query.date = { $lt: new Date() };
    } else if (status === "upcoming") {
      query.date = { $gte: new Date() };
      query.isActive = true;
    }

    const events = await Event.find(query)
      .populate("clubId", "name")
      .populate("userId", "name email")
      .populate("admins", "name email")
      .populate("attendees", "name email")
      .sort({ date: 1, time: 1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Event.countDocuments(query);

    const eventsWithRegistrationCounts = await Promise.all(
      events.map(async (event) => {
        const registrationCount = await Registration.countDocuments({
          eventId: event._id,
          status: { $in: ["registered", "attended"] },
        });

        return {
          ...event.toObject(),
          registrationCount,
        };
      })
    );

    res.status(200).json({
      events: eventsWithRegistrationCounts,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
      status,
    });
  } catch (error) {
    console.error("Error fetching admin events:", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

export const getAdminEventStats = async (req, res) => {
  try {
    const userId = req.user._id;

    // First, get all clubs where the user is an admin
    const userClubs = await Club.find({ admins: userId }).select("_id");
    const clubIds = userClubs.map((club) => club._id);

    // Build query to include events where user is admin OR events from clubs where user is admin
    const baseQuery = {
      $or: [
        { admins: userId }, // Events where user is directly an admin
        { clubId: { $in: clubIds } }, // Events from clubs where user is admin
      ],
    };

    const totalEvents = await Event.countDocuments(baseQuery);
    const activeEvents = await Event.countDocuments({
      ...baseQuery,
      isActive: true,
      registrationDeadline: { $gte: new Date() },
    });
    const pastEvents = await Event.countDocuments({
      ...baseQuery,
      date: { $lt: new Date() },
    });
    const upcomingEvents = await Event.countDocuments({
      ...baseQuery,
      date: { $gte: new Date() },
      isActive: true,
    });

    const events = await Event.find(baseQuery).select("attendees");
    const totalAttendees = events.reduce(
      (total, event) => total + event.attendees.length,
      0
    );

    res.status(200).json({
      totalEvents,
      activeEvents,
      pastEvents,
      upcomingEvents,
      totalAttendees,
    });
  } catch (error) {
    console.error("Error fetching admin event stats:", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

export const searchEventsByName = async (req, res) => {
  try {
    const { characters } = req.query;
    if (!characters) {
      return res.status(400).json({ message: "Characters are required" });
    }
    const regexPattern = `^[${characters}]`;
    const events = await Event.find({
      title: { $regex: regexPattern, $options: "i" },
      isActive: true,
    })
      .populate("clubId", "name")
      .populate("userId", "name email")
      .limit(10);
    return res.status(200).json({ events });
  } catch (error) {
    console.log(error);
    return res.status(500).json({ message: "Internal Server Error" });
  }
};

export const getFeaturedEvents = async (req, res) => {
  try {
    const events = await Event.find({
      isActive: true,
      date: { $gte: new Date() },
    })
      .populate("clubId", "name")
      .populate("userId", "name email")
      .populate("admins", "name email")
      .sort({ createdAt: -1, date: 1 })
      .limit(10);

    res.status(200).json({
      events,
      total: events.length,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

export const getAllFutureEvents = async (req, res) => {
  try {
    const { page = 1, limit = 10, search, category } = req.query;
    const query = {
      isActive: true,
      date: { $gte: new Date() },
    };

    if (category) {
      query.category = category;
    }

    if (search && search.trim()) {
      query.title = { $regex: search.trim(), $options: "i" };
    }

    const events = await Event.find(query)
      .populate("clubId", "name")
      .populate("userId", "name email")
      .populate("admins", "name email")
      .sort({ date: 1, time: 1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Event.countDocuments(query);

    res.status(200).json({
      events,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
      hasNextPage: page < Math.ceil(total / limit),
      hasPrevPage: page > 1,
    });
  } catch (error) {
    console.error("Error fetching future events:", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

export const getEventCategories = async (req, res) => {
  try {
    const categories = await Event.distinct("category", {
      isActive: true,
      date: { $gte: new Date() },
    });

    const sortedCategories = categories.sort();

    res.status(200).json({
      categories: sortedCategories,
    });
  } catch (error) {
    console.error("Error fetching event categories:", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

export const getUserEvents = async (req, res) => {
  try {
    const userId = req.user._id;
    const {
      page = 1,
      limit = 10,
      status = "all",
      search,
      category,
    } = req.query;

    const query = {
      $or: [{ userId: userId }, { admins: userId }, { attendees: userId }],
    };

    if (status === "active") {
      query.isActive = true;
      query.registrationDeadline = { $gte: new Date() };
    } else if (status === "inactive") {
      query.isActive = false;
    } else if (status === "past") {
      query.date = { $lt: new Date() };
    } else if (status === "upcoming") {
      query.date = { $gte: new Date() };
      query.isActive = true;
    } else if (status === "created") {
      query.userId = userId;
    } else if (status === "admin") {
      query.admins = userId;
    } else if (status === "attending") {
      query.attendees = userId;
    }

    if (category && category !== "all") {
      query.category = category;
    }

    if (search && search.trim()) {
      query.title = { $regex: search.trim(), $options: "i" };
    }

    const events = await Event.find(query)
      .populate("clubId", "name")
      .populate("userId", "name email")
      .populate("admins", "name email")
      .populate("attendees", "name email")
      .sort({ date: 1, time: 1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Event.countDocuments(query);

    const eventsWithRegistrationCounts = await Promise.all(
      events.map(async (event) => {
        const isAdmin = event.admins.some(
          (adminId) => adminId.toString() === userId.toString()
        );

        const userRegistration = await Registration.findOne({
          eventId: event._id,
          userId: userId,
        });

        const eventData = {
          ...event.toObject(),
          registration: userRegistration,
        };

        if (isAdmin) {
          const registrationCount = await Registration.countDocuments({
            eventId: event._id,
            status: { $in: ["registered", "attended"] },
          });
          return {
            ...eventData,
            registrationCount,
            userRole: "admin",
          };
        } else if (event.userId.toString() === userId.toString()) {
          return {
            ...eventData,
            userRole: "creator",
          };
        } else {
          return {
            ...eventData,
            userRole: "attendee",
          };
        }
      })
    );

    res.status(200).json({
      events: eventsWithRegistrationCounts,
      totalPages: Math.ceil(total / limit),
      currentPage: parseInt(page),
      total,
      hasNextPage: page < Math.ceil(total / limit),
      hasPrevPage: page > 1,
      status,
    });
  } catch (error) {
    console.error("Error fetching user events:", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

export const getUserEventCategories = async (req, res) => {
  try {
    const userId = req.user._id;

    const categories = await Event.distinct("category", {
      $or: [{ userId: userId }, { admins: userId }, { attendees: userId }],
    });

    const sortedCategories = categories.sort();

    res.status(200).json({
      categories: sortedCategories,
    });
  } catch (error) {
    console.error("Error fetching user event categories:", error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};
