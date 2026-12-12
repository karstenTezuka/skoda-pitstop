package expo.modules.routedirections

import android.location.Address
import android.location.Geocoder
import android.os.Build
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.Locale

/**
 * Android side of the route/place module. Place names come from the platform
 * Geocoder (no location permission needed: it only looks up coordinates we pass).
 * Android has no free on-device driving-directions API, so `driving` returns no
 * routes and the app draws the straight start → end line instead.
 */
class RouteDirectionsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("RouteDirectionsModule")

    AsyncFunction("driving") { _: Double, _: Double, _: Double, _: Double ->
      emptyList<Map<String, Any>>()
    }

    AsyncFunction("placeName") { lat: Double, lon: Double, promise: Promise ->
      val context = appContext.reactContext
      if (context == null || !Geocoder.isPresent()) {
        promise.reject(CodedException("ERR_GEOCODER", "Geocoder unavailable", null))
        return@AsyncFunction
      }
      val geocoder = Geocoder(context, Locale.getDefault())
      // Same contract as iOS: null = no such place (safe to remember); an error = try later.
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        geocoder.getFromLocation(lat, lon, 1, object : Geocoder.GeocodeListener {
          override fun onGeocode(addresses: MutableList<Address>) {
            promise.resolve(addresses.firstOrNull()?.let(::partsOf))
          }

          override fun onError(errorMessage: String?) {
            promise.reject(CodedException("ERR_GEOCODER", errorMessage ?: "Geocoder failed", null))
          }
        })
      } else {
        try {
          @Suppress("DEPRECATION")
          val addresses = geocoder.getFromLocation(lat, lon, 1)
          promise.resolve(addresses?.firstOrNull()?.let(::partsOf))
        } catch (e: Exception) {
          promise.reject(CodedException("ERR_GEOCODER", e.message ?: "Geocoder failed", e))
        }
      }
    }
  }

  private fun partsOf(a: Address): Map<String, String> {
    val parts = mutableMapOf<String, String>()
    a.subLocality?.let { parts["subLocality"] = it }
    a.locality?.let { parts["locality"] = it }
    (a.featureName ?: a.thoroughfare)?.let { parts["name"] = it }
    return parts
  }
}
