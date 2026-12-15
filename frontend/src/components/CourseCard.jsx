import { Link } from 'react-router-dom';
import { Star, PlayCircle, Clock } from 'lucide-react';

export default function CourseCard({ course }) {
  const isFree = Number(course.price) === 0;
  const rating = Number(course.averageRating || 4.8).toFixed(1);
  const hours = Math.max(1, Math.round((course.totalDurationMinutes || 60) / 60));

  return (
    <Link to={`/courses/${course.id}`} className="course-card">
      <div className="course-thumb">
        <img
          src={
            course.thumbnailUrl ||
            'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=900&q=80'
          }
          alt={course.title}
        />
        <div className="course-badge-overlay">
          {course.isBestseller && <span className="badge badge-bestseller">Top Batch</span>}
          {isFree && <span className="badge badge-free">Free</span>}
        </div>
      </div>

      <div className="course-body">
        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#6d28d9' }}>
          {course.category} • {course.level}
        </span>
        <h3 className="course-title">{course.title}</h3>
        <div className="course-instructor">{course.instructorName}</div>

        <div className="rating-row">
          <span className="rating-score">{rating}</span>
          <div style={{ display: 'flex', color: '#f59e0b' }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Star
                key={n}
                size={14}
                fill={n <= Math.round(Number(rating)) ? '#f59e0b' : 'none'}
              />
            ))}
          </div>
          <span style={{ color: '#6a6f73', fontSize: '0.8rem' }}>
            ({(course.studentCount || 120).toLocaleString()} aspirants)
          </span>
        </div>

        <div className="course-meta">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <PlayCircle size={13} /> {course.lessonCount || 0} video lectures
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Clock size={13} /> {hours}h
          </span>
        </div>

        <div className="course-price-row">
          {isFree ? (
            <span className="price-now" style={{ color: '#059669' }}>
              Free
            </span>
          ) : (
            <>
              <span className="price-now">₹{Number(course.price).toLocaleString('en-IN')}</span>
              {Number(course.originalPrice) > Number(course.price) && (
                <span className="price-old">
                  ₹{Number(course.originalPrice).toLocaleString('en-IN')}
                </span>
              )}
              <span style={{ marginLeft: 'auto', fontSize: '0.74rem', color: '#6d28d9', fontWeight: 700 }}>
                or Free w/ Pass
              </span>
            </>
          )}
        </div>
      </div>
    </Link>
  );
}
