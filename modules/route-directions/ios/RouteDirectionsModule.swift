import ExpoModulesCore
import MapKit

/// Asks Apple Maps for driving routes between two points (every alternative, as
/// plain numbers) and for short place names. Choosing, caching and throttling happen in TS.
public class RouteDirectionsModule: Module {
    public func definition() -> ModuleDefinition {
        Name("RouteDirectionsModule")

        AsyncFunction("driving") { (fromLat: Double, fromLon: Double, toLat: Double, toLon: Double) async throws -> [[String: Any]] in
            let request = MKDirections.Request()
            request.source = Self.item(fromLat, fromLon)
            request.destination = Self.item(toLat, toLon)
            request.transportType = .automobile
            request.requestsAlternateRoutes = true
            let response = try await MKDirections(request: request).calculate()
            return response.routes.map { route in
                let count = route.polyline.pointCount
                var coords = [CLLocationCoordinate2D](repeating: kCLLocationCoordinate2DInvalid, count: count)
                route.polyline.getCoordinates(&coords, range: NSRange(location: 0, length: count))
                return [
                    "distanceM": route.distance,
                    "durationS": route.expectedTravelTime,
                    "points": coords.map { [$0.latitude, $0.longitude] },
                ]
            }
        }

        AsyncFunction("placeName") { (lat: Double, lon: Double) async throws -> [String: String]? in
            // CLGeocoder is deprecated on iOS 26 but still the only API that gives a
            // neighbourhood ("Indiranagar", "HSR Layout"); MKReverseGeocodingRequest only has full addresses.
            // Returns nil only for "no such place"; network errors and throttling throw, so the
            // caller can retry later instead of remembering the spot as nameless.
            let placemarks: [CLPlacemark]
            do {
                placemarks = try await CLGeocoder().reverseGeocodeLocation(CLLocation(latitude: lat, longitude: lon))
            } catch let error as CLError where error.code == .geocodeFoundNoResult {
                return nil
            }
            guard let p = placemarks.first else { return nil }
            var parts: [String: String] = [:]
            parts["subLocality"] = p.subLocality
            parts["locality"] = p.locality
            parts["name"] = p.name
            return parts
        }
    }

    private static func item(_ lat: Double, _ lon: Double) -> MKMapItem {
        let coordinate = CLLocationCoordinate2D(latitude: lat, longitude: lon)
        if #available(iOS 26.0, *) {
            return MKMapItem(location: CLLocation(latitude: lat, longitude: lon), address: nil)
        }
        return MKMapItem(placemark: MKPlacemark(coordinate: coordinate))
    }
}
